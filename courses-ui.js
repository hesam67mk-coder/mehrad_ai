import {escapeHTML as esc} from './logo.js';

export async function showCourses({view,api,server}){
  view.innerHTML='<div class="container section"><div class="page-top"><h1>دوره‌های آموزشی</h1><p>دوره‌های منتشرشدهٔ مهراد AI</p></div><div id="course-catalog" aria-live="polite">در حال دریافت دوره‌ها…</div></div>';
  const catalog=view.querySelector('#course-catalog');
  if(!server){catalog.innerHTML='<p class="account-notice">فهرست دوره‌ها پس از اتصال سرور در دسترس است.</p>';return;}
  try{
    const {courses}=await api('courses');
    if(!catalog.isConnected)return;
    catalog.className='course-grid';
    catalog.innerHTML=courses.length?courses.map(course=>`<article class="panel course-card"><span class="badge">منتشرشده</span><h2>${esc(course.title)}</h2><p>${esc(course.description)}</p></article>`).join(''):'<p class="empty">هنوز دوره‌ای منتشر نشده است.</p>';
  }catch(error){if(catalog.isConnected){catalog.className='error';catalog.textContent=error.message;}}
}

export async function showCourseAdmin({view,api,server,user,onUnauthorized}){
  if(!server){view.innerHTML='<div class="container section"><h1>مدیریت دوره‌ها</h1><p class="account-notice">ساخت و انتشار دوره به نسخهٔ دارای سرور نیاز دارد.</p></div>';return;}
  if(!user){onUnauthorized();return;}
  if(!user.isAdmin){view.innerHTML='<div class="container section"><h1>دسترسی محدود</h1><p class="error">فقط مدیر می‌تواند دوره‌ها را مدیریت کند.</p></div>';return;}
  view.innerHTML=`<div class="container section"><div class="page-top project-heading"><div><h1>مدیریت دوره‌ها</h1><p>دوره را آماده کنید و هر زمان آماده بود منتشر کنید.</p></div><a class="button secondary small" href="#courses">مشاهدهٔ دوره‌های منتشرشده</a></div><div class="course-admin-layout"><section class="panel"><h2 id="course-form-heading">دورهٔ تازه</h2><form id="course-form"><div class="field"><label for="course-title">عنوان دوره</label><input id="course-title" required maxlength="120"></div><div class="field"><label for="course-description">توضیحات دوره</label><textarea id="course-description" required maxlength="5000" rows="7"></textarea></div><div class="field"><label for="course-status">وضعیت دوره</label><select id="course-status"><option value="draft">پیش‌نویس</option><option value="published">منتشرشده</option></select><small>پیش‌نویس‌ها برای کاربران نمایش داده نمی‌شوند.</small></div><p id="course-message" class="form-message" role="status" aria-live="polite"></p><div class="profile-form-actions"><button type="submit" class="button">ذخیرهٔ دوره</button><button type="button" id="new-course" class="button secondary">دورهٔ تازه</button></div></form></section><section class="panel"><h2>دوره‌های شما</h2><div id="admin-course-list" aria-live="polite"></div></section></div></div>`;
  const form=view.querySelector('#course-form'),list=view.querySelector('#admin-course-list'),message=view.querySelector('#course-message');
  const title=form.querySelector('#course-title'),description=form.querySelector('#course-description'),status=form.querySelector('#course-status');
  const heading=view.querySelector('#course-form-heading');
  let editingId=null,saving=false;
  function reset(){editingId=null;form.reset();heading.textContent='دورهٔ تازه';message.textContent='';}
  function feedback(text,error=false){message.className=error?'error':'profile-success';message.textContent=text;}
  async function load(){
    list.className='';
    list.textContent='در حال دریافت دوره‌ها…';
    try{
      const {courses}=await api('admin/courses');
      if(!list.isConnected)return;
      list.innerHTML=courses.length?courses.map(course=>`<article class="course-admin-card"><span class="badge ${course.status==='draft'?'draft-badge':''}">${course.status==='draft'?'پیش‌نویس':'منتشرشده'}</span><h3>${esc(course.title)}</h3><p>${esc(course.description)}</p><button type="button" class="button secondary small" data-edit-course="${esc(course.id)}">ویرایش دوره</button></article>`).join(''):'<p class="muted">هنوز دوره‌ای نساخته‌اید.</p>';
      list.querySelectorAll('[data-edit-course]').forEach(button=>button.addEventListener('click',()=>{
        if(saving)return;
        const course=courses.find(item=>item.id===button.dataset.editCourse);
        editingId=course.id;title.value=course.title;description.value=course.description;status.value=course.status;
        heading.textContent='ویرایش دوره';message.textContent='';title.focus();
      }));
    }catch(error){if(!list.isConnected)return;if(error.status===401){onUnauthorized();return;}list.className='error';list.textContent=error.message;}
  }
  form.querySelector('#new-course').addEventListener('click',reset);
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(saving)return;
    if(!title.value.trim()||!description.value.trim()){feedback('عنوان و توضیحات دوره را وارد کنید.',true);return;}
    saving=true;const buttons=form.querySelectorAll('button');buttons.forEach(button=>button.disabled=true);message.textContent='';
    try{
      const {course}=await api(editingId?`admin/courses/${encodeURIComponent(editingId)}`:'admin/courses',{method:'POST',body:JSON.stringify({title:title.value,description:description.value,status:status.value})});
      if(!form.isConnected)return;
      editingId=course.id;heading.textContent='ویرایش دوره';
      feedback(course.status==='published'?'دوره ذخیره و منتشر شد.':'پیش‌نویس ذخیره شد؛ فقط مدیر آن را می‌بیند.');
      await load();
    }catch(error){if(!form.isConnected)return;if(error.status===401){onUnauthorized();return;}feedback(error.message,true);}
    finally{saving=false;buttons.forEach(button=>button.disabled=false);}
  });
  await load();
}
