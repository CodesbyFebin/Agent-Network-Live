//! Explicit local, read-only Git adapter. Never exposed as arbitrary filesystem access over HTTP.
use crate::store::{bad,Error,R,dig,sha,MAX_BODY};
use serde_json::{Value,json};
use std::{io::Read,path::Path,process::{Command,Stdio}};
use wait_timeout::ChildExt;
fn git(repo:&Path,args:&[&str],limit:usize)->R<Vec<u8>>{
 let mut p=Command::new("git");p.arg("-C").arg(repo).arg("--no-optional-locks").args(args).env_remove("GIT_DIR").env_remove("GIT_WORK_TREE").env_remove("GIT_OBJECT_DIRECTORY").env_remove("GIT_ALTERNATE_OBJECT_DIRECTORIES").env("GIT_TERMINAL_PROMPT","0").stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null());
 let mut child=p.spawn().map_err(|_|Error(503,"Git executable not available".into()))?;let mut output=Vec::new();let mut stdout=child.stdout.take().ok_or_else(||Error(503,"Git output unavailable".into()))?;
 // Consume only a bounded result. A separate reader thread ensures hung Git is killed.
 let read=std::thread::spawn(move||{let r=stdout.by_ref().take((limit+1) as u64).read_to_end(&mut output);(r,output)});
 let status=child.wait_timeout(std::time::Duration::from_secs(5))?;if status.is_none(){let _=child.kill();let _=child.wait();let _=read.join();return bad(503,"Git operation timeout")}
 let (result,bytes)=read.join().map_err(|_|Error(503,"Git reader failed".into()))?;result?;if !status.unwrap().success()||bytes.len()>limit{return bad(422,"Git operation failed or exceeded bound")}Ok(bytes)
}
fn text_git(repo:&Path,args:&[&str])->R<String>{String::from_utf8(git(repo,args,4096)?).map(|s|s.trim().to_owned()).map_err(|_|Error(422,"Invalid Git text".into()))}
fn hex(s:&str,n:usize)->bool{s.len()==n&&s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
pub fn prove(repo:&Path,commit:&str)->R<Value>{
 let format=text_git(repo,&["rev-parse","--show-object-format"])?;let length=match format.as_str(){"sha1"=>40,"sha256"=>64,_=>return bad(422,"Unsupported Git object format")};if !hex(commit,length){return bad(422,"Full commit object ID required")}
 let resolved=text_git(repo,&["rev-parse","--verify",&format!("{commit}^{{commit}}")])?;if resolved!=commit{return bad(422,"Exact commit mismatch")}
 let root=text_git(repo,&["rev-parse","--verify",&format!("{commit}^{{tree}}")])?;if !hex(&root,length){return bad(422,"Invalid Git tree")}
 let listing=git(repo,&["ls-tree","-rz","--full-tree",commit],MAX_BODY)?;let mut files=Vec::new();let mut total=0usize;
 for item in listing.split(|b|*b==0).filter(|b|!b.is_empty()){
  if files.len()>=200{return bad(422,"File count limit")}
  let item=std::str::from_utf8(item).map_err(|_|Error(422,"Git path is not UTF-8".into()))?;
  let (meta,path)=item.split_once('\t').ok_or_else(||Error(422,"Invalid Git entry".into()))?;let parts=meta.split(' ').collect::<Vec<_>>();
  if parts.len()!=3||parts[1]!="blob"||!(parts[0]=="100644"||parts[0]=="100755")||!hex(parts[2],length){return bad(422,"Only regular Git blobs accepted; symlinks and submodules refused")}
  if path.len()>300||path.starts_with('/')||path.contains('\\')||path.split('/').any(|p|p.is_empty()||p=="."||p==".."){return bad(422,"Unsafe Git path")}
  let size=text_git(repo,&["cat-file","-s",parts[2]])?.parse::<usize>().map_err(|_|Error(422,"Invalid Git object size".into()))?;
  if size>200000||total.saturating_add(size)>MAX_BODY{return bad(422,"Git source byte limit")}
  let b=git(repo,&["cat-file","blob",parts[2]],size)?;if size!=b.len(){return bad(422,"Git blob size mismatch")}total+=size;files.push(json!({"path":path,"size":size,"sha256":sha(b),"gitObject":parts[2],"mode":parts[0]}));
 }
 if files.is_empty(){return bad(422,"Empty Git source tree")}files.sort_by(|a,b|a["path"].as_str().unwrap().encode_utf16().cmp(b["path"].as_str().unwrap().encode_utf16()));
 let manifest=json!({"domain":"anl.git-source.v1","objectFormat":format,"commit":commit,"tree":root,"files":files,"totalBytes":total});Ok(json!({"manifest":manifest,"digest":dig(&manifest)?,"trust":"Actual local Git object reads; not a remote signature or CI attestation"}))
}
