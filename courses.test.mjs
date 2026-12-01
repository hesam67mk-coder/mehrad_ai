import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {scryptSync} from 'node:crypto';

test('only configured admins manage courses; drafts never appear in public reads and publication persists',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'mehrad-courses-'));
  let child,base;
  async function start(){
    child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',DATA_DIR:directory,NODE_ENV:'test',ADMIN_USER_IDS:'course-admin',APP_URL:'',RENDER_EXTERNAL_URL:'',RESEND_API_KEY:'',MAIL_TEST_URL:''},stdio:['ignore','pipe','pipe']});
    base=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Server timeout')),10000);
      child.stdout.on('data',buffer=>{const match=buffer.toString().match(/http:\/\/localhost:(\d+)/);if(match){clearTimeout(timer);resolve(`http://127.0.0.1:${match[1]}`);}});
      child.once('error',error=>{clearTimeout(timer);reject(error);});child.once('exit',code=>{clearTimeout(timer);reject(Error(`Server exited: ${code}`));});
    });
  }
  async function stop(){if(child&&!child.killed){const exited=once(child,'exit');child.kill();await exited;}}
  const post=(path,data,cookie,headers={})=>fetch(`${base}/api/${path}`,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...headers},body:JSON.stringify(data)});
  const get=(path,cookie)=>fetch(`${base}/api/${path}`,{headers:cookie?{Cookie:cookie}:{}});
  try{
    const database=new DatabaseSync(join(directory,'mehrad.sqlite'));
    database.exec('CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL)');
    const password='course-admin-test-password',salt='course-test-salt';
    database.prepare('INSERT INTO users VALUES(?,?,?,?)').run('course-admin','مدیر','admin@example.test',`${salt}:${scryptSync(password,salt,64).toString('hex')}`);database.close();
    await start();
    const login=await post('login',{email:'admin@example.test',password});assert.equal(login.status,200);
    assert.equal((await login.json()).user.isAdmin,true);
    const adminCookie=login.headers.get('set-cookie').split(';')[0];
    const registration=await post('register',{name:'کاربر',email:'reader@example.test',password:'reader-test-password',isAdmin:true,role:'admin',id:'course-admin'});
    assert.equal(registration.status,201);assert.equal((await registration.json()).user.isAdmin,false);
    const readerCookie=registration.headers.get('set-cookie').split(';')[0];
    const draft={title:'  دورهٔ اول  ',description:'توضیحات دوره\nخط دوم',status:'draft'};
    assert.equal((await get('admin/courses')).status,401);
    assert.equal((await post('admin/courses',draft)).status,401);
    assert.equal((await get('admin/courses',readerCookie)).status,403);
    assert.equal((await post('admin/courses',draft,readerCookie)).status,403);
    const created=await post('admin/courses',draft,adminCookie);assert.equal(created.status,201);
    const {course}=await created.json();assert.equal(course.title,draft.title.trim());assert.equal(course.status,'draft');
    for(const cookie of [undefined,readerCookie,adminCookie]){
      assert.deepEqual((await (await get('courses',cookie)).json()).courses,[]);
      assert.equal((await get(`courses/${course.id}`,cookie)).status,404);
    }
    assert.equal((await (await get('admin/courses',adminCookie)).json()).courses.length,1);
    assert.equal((await get(`admin/courses/${course.id}`,readerCookie)).status,403);
    assert.equal((await post(`admin/courses/${course.id}`,{...draft,status:'published'},readerCookie)).status,403);
    assert.equal((await post('profile',{name:'Reader',bio:'',isAdmin:true,role:'admin'},readerCookie)).status,200);
    assert.equal((await post('admin/courses',draft,readerCookie)).status,403);
    for(const invalid of [{title:' '},{title:'a'.repeat(121)},{title:'A\nB'},{description:''},{description:'a'.repeat(5001)},{description:{}},{status:'invalid'},{status:undefined}]){
      assert.equal((await post('admin/courses',{...draft,...invalid},adminCookie)).status,400);
      assert.equal((await post(`admin/courses/${course.id}`,{...draft,...invalid},adminCookie)).status,400);
    }
    assert.equal((await post(`admin/courses/${course.id}`,draft,adminCookie,{Origin:'https://evil.example'})).status,403);
    assert.equal((await post('admin/courses/missing',draft,adminCookie)).status,404);
    const published={title:'عنوان ویرایش‌شده <script>',description:'توضیحات تازه <img src=x onerror=alert(1)>',status:'published'};
    assert.equal((await post(`admin/courses/${course.id}`,published,adminCookie)).status,200);
    const listing=(await (await get('courses')).json()).courses;
    assert.equal(listing.length,1);assert.equal(listing[0].id,course.id);assert.equal(listing[0].title,published.title);
    assert.equal((await (await get(`courses/${course.id}`)).json()).course.description,published.description);
    await stop();await start();
    assert.equal((await (await get('courses')).json()).courses.length,1);
    assert.equal((await post(`admin/courses/${course.id}`,{...published,status:'draft'},adminCookie)).status,200);
    assert.deepEqual((await (await get('courses')).json()).courses,[]);
    assert.equal((await get(`courses/${course.id}`,readerCookie)).status,404);
    assert.equal((await (await get(`admin/courses/${course.id}`,adminCookie)).json()).course.createdAt,course.createdAt);
    const moduleResponse=await fetch(base+'/courses-ui.js');assert.equal(moduleResponse.status,200);assert.match(moduleResponse.headers.get('content-type'),/javascript/);
    await post('logout',{},adminCookie);
    assert.equal((await post(`admin/courses/${course.id}`,published,adminCookie)).status,401);
  }finally{await stop();await rm(directory,{recursive:true,force:true});}
});
