//! Fixed pure worker boundary, installed in the child after dynamic loading.
//! All files and sockets are denied; only a narrow process-local syscall set is allowed.
use crate::store::{bad,R,Error};
#[cfg(all(target_os="linux",any(target_arch="x86_64",target_arch="aarch64")))]
fn install_linux()->R<i64>{
 use libc::*;
 unsafe{
  if syscall(SYS_close_range,3u32,u32::MAX,0u32)!=0{return bad(503,"Worker descriptor isolation failed")}
  if prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0)!=0{return bad(503,"Worker privilege lock failed")}
  // Landlock filesystem deny-all. Kernel versions lacking Landlock still
  // receive the mandatory seccomp allowlist, which denies open and socket.
  let abi=syscall(SYS_landlock_create_ruleset, std::ptr::null::<u8>(),0usize,1u32);
  if abi>=1 {
   let rights:u64=(1u64<<13)-1 | if abi>=2{1<<13}else{0} | if abi>=3{1<<14}else{0};
   let fd=syscall(SYS_landlock_create_ruleset,&rights as *const u64,8usize,0u32);
   if fd<0{return bad(503,"Worker Landlock creation failed")}
   let r=syscall(SYS_landlock_restrict_self,fd as i32,0u32);close(fd as i32);
   if r!=0{return bad(503,"Worker Landlock restriction failed")}
  }
  #[cfg(target_arch="x86_64")] const ARCH:u32=0xc000003e;
  #[cfg(target_arch="aarch64")] const ARCH:u32=0xc00000b7;
  // Exact architecture plus syscall number. An x32 syscall never matches.
  let mut f:Vec<sock_filter>=vec![
   sock_filter{code:0x20,jt:0,jf:0,k:4},sock_filter{code:0x15,jt:1,jf:0,k:ARCH},
   sock_filter{code:0x06,jt:0,jf:0,k:0x80000000},sock_filter{code:0x20,jt:0,jf:0,k:0}];
  let allowed=[SYS_read,SYS_write,SYS_readv,SYS_writev,SYS_close,SYS_fstat,SYS_newfstatat,SYS_lseek,SYS_brk,SYS_mmap,SYS_munmap,SYS_mremap,SYS_mprotect,SYS_madvise,SYS_futex,SYS_clock_gettime,SYS_rt_sigaction,SYS_rt_sigprocmask,SYS_rt_sigreturn,SYS_sigaltstack,SYS_getpid,SYS_gettid,SYS_exit,SYS_exit_group,SYS_sched_yield];
  for nr in allowed{
   f.push(sock_filter{code:0x15,jt:0,jf:1,k:nr as u32});
   f.push(sock_filter{code:0x06,jt:0,jf:0,k:0x7fff0000});
  }
  f.push(sock_filter{code:0x06,jt:0,jf:0,k:0x00050000 | EPERM as u32});
  let prog=sock_fprog{len:f.len() as u16,filter:f.as_mut_ptr()};
  if prctl(PR_SET_SECCOMP,2,&prog as *const sock_fprog,0,0)!=0{return bad(503,"Mandatory worker seccomp filter failed")}
  Ok(abi as i64)
 }
}
pub fn install()->R<i64>{
 #[cfg(all(target_os="linux",any(target_arch="x86_64",target_arch="aarch64")))] {install_linux()}
 #[cfg(not(all(target_os="linux",any(target_arch="x86_64",target_arch="aarch64"))))] {bad(503,"Worker isolation unsupported on this platform")}
}
pub fn probe()->R<()>{
 let landlock=install()?;
 #[cfg(all(target_os="linux",any(target_arch="x86_64",target_arch="aarch64")))] unsafe{
  let socket=libc::socket(libc::AF_INET,libc::SOCK_STREAM,0);
  let socket_denied=socket<0&&*libc::__errno_location()==libc::EPERM;
  if socket>=0{libc::close(socket);}
  let path=b"/etc/hostname\0";
  let fd=libc::open(path.as_ptr().cast(),libc::O_RDONLY);
  let open_denied=fd<0&&*libc::__errno_location()==libc::EPERM;
  if fd>=0{libc::close(fd);}
  if !socket_denied||!open_denied{return Err(Error(503,"Worker boundary probe failed".into()))}
  println!("{}",serde_json::json!({"seccomp":true,"landlockAbi":landlock.max(0),"socketDenied":true,"fileOpenDenied":true}));Ok(())
 }
 #[cfg(not(all(target_os="linux",any(target_arch="x86_64",target_arch="aarch64"))))] {let _=landlock;bad(503,"Worker isolation unsupported")}
}
