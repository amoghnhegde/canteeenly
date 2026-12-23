import { useEffect, useMemo, useState } from 'react'
import { Leaf, Search, Star, ArrowRight, Clock3, Utensils, MessageCircle, Megaphone, LayoutDashboard, Plus, LogOut, X, Check, Menu as MenuIcon } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'
type Dish = { id:number; name:string; description:string; category:string; price:number; image_url:string; is_available:boolean }
type Notice = { id:number; title:string; body:string }
type Feedback = { id:number; message:string; category:string; is_read:boolean; created_at:string }
type Overview = { dishes:number; ratings:number; unread_feedback:number; prepared_portions:number; wasted_portions:number; waste_percent:number }
type FoodWasteRecord = { id:number; dish_name:string; record_date:string; prepared_portions:number; sold_portions:number; discarded_portions:number; grams_per_portion:number; cost_per_portion:number; reason:string; note:string; created_at:string }
type FoodWasteAnalytics = { total_records:number; total_prepared:number; total_sold:number; total_discarded:number; unsold_portions:number; remaining_portions:number; waste_kg:number; waste_percentage:number; estimated_cost_loss:number; daily_trend:{date:string;prepared:number;sold:number;discarded:number}[]; top_wasted_dishes:{dish_name:string;discarded_portions:number;waste_kg:number}[] }

function money(value:number){ return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value) }
function App(){
  const [dishes,setDishes]=useState<Dish[]>([])
  const [notices,setNotices]=useState<Notice[]>([])
  const [category,setCategory]=useState('All')
  const [query,setQuery]=useState('')
  const [toast,setToast]=useState('')
  const [ratingDish,setRatingDish]=useState<Dish|null>(null)
  const [stars,setStars]=useState(5)
  const [feedbackOpen,setFeedbackOpen]=useState(false)
  const [feedback,setFeedback]=useState('')
  const [adminOpen,setAdminOpen]=useState(false)
  const [loggedIn,setLoggedIn]=useState(false)
  const [username,setUsername]=useState('admin')
  const [password,setPassword]=useState('')
  const [overview,setOverview]=useState<Overview|null>(null)
  const [adminDishes,setAdminDishes]=useState<Dish[]>([])
  const [adminFeedback,setAdminFeedback]=useState<Feedback[]>([])\n  const [adminAnnouncements,setAdminAnnouncements]=useState<Notice[]>([])\n  const [announcementForm,setAnnouncementForm]=useState({title:'',body:''})
  const [dishForm,setDishForm]=useState({name:'',description:'',category:'Breakfast',price:'',image_url:'',is_available:true})
  const [wasteForm,setWasteForm]=useState({dish_name:'',prepared_portions:'',wasted_portions:'',note:''})
  const [foodWasteRecords,setFoodWasteRecords]=useState<FoodWasteRecord[]>([])
  const [foodWasteAnalytics,setFoodWasteAnalytics]=useState<FoodWasteAnalytics|null>(null)
  const [foodWasteForm,setFoodWasteForm]=useState({dish_name:'',record_date:new Date().toISOString().slice(0,10),prepared_portions:'',sold_portions:'',discarded_portions:'',grams_per_portion:'250',cost_per_portion:'0',reason:'Overproduction',note:''})
  const [mobileNav,setMobileNav]=useState(false)

  async function request(path:string, options:RequestInit={}) {
    const res=await fetch(API+path,{...options,credentials:'include',headers:{'Content-Type':'application/json',...(options.headers||{})}})
    const data=await res.json().catch(()=>({}))
    if(!res.ok) throw new Error(data.detail||'Something went wrong')
    return data
  }
  async function load(){
    try {
      const [d,n]=await Promise.all([request('/api/menu'),request('/api/announcements')])
      setDishes(d); setNotices(n)
    } catch { setToast('Could not connect to the Canteenly API. Start the backend and refresh.') }
  }
  useEffect(()=>{load()},[])
  useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),3500);return ()=>clearTimeout(t)}},[toast])
  const categories=['All','Breakfast','Lunch','Snacks','Beverages']
  const visible=useMemo(()=>dishes.filter(d=>(category==='All'||d.category===category)&&d.name.toLowerCase().includes(query.toLowerCase())),[dishes,category,query])

  async function submitRating(){
    if(!ratingDish)return
    try{await request('/api/ratings',{method:'POST',body:JSON.stringify({dish_id:ratingDish.id,stars})});setToast('Thanks for sharing your rating!');setRatingDish(null)}
    catch(e){setToast((e as Error).message)}
  }
  async function submitFeedback(){
    try{await request('/api/feedback',{method:'POST',body:JSON.stringify({message:feedback,category:'General'})});setToast('Feedback sent. Thank you!');setFeedback('');setFeedbackOpen(false)}
    catch(e){setToast((e as Error).message)}
  }
  async function login(){
    try{
      await request('/api/admin/login',{method:'POST',body:JSON.stringify({username,password})})
      await request('/api/admin/me')
      setPassword('')
      await loadAdmin()
      setLoggedIn(true)
      setToast('Welcome to the admin dashboard')
    } catch(e){
      setLoggedIn(false)
      setToast((e as Error).message)
    }
  }
  async function loadAdmin(){
    const [o,d,f,w,a,n]=await Promise.all([
      request('/api/admin/overview'),
      request('/api/admin/dishes'),
      request('/api/admin/feedback'),
      request('/api/admin/food-waste'),
      request('/api/admin/food-waste/analytics'),
      request('/api/announcements')
    ])
    setOverview(o);setAdminDishes(d);setAdminFeedback(f)
    setFoodWasteRecords(w);setFoodWasteAnalytics(a);setAdminAnnouncements(n)
  }
  async function addDish(e:React.FormEvent){
    e.preventDefault()
    try{await request('/api/admin/dishes',{method:'POST',body:JSON.stringify({...dishForm,price:Number(dishForm.price)})});setDishForm({name:'',description:'',category:'Breakfast',price:'',image_url:'',is_available:true});await load();await loadAdmin();setToast('Dish added')}
    catch(e){setToast((e as Error).message)}
  }
  async function deleteDish(id:number){
    try{await request('/api/admin/dishes/'+id,{method:'DELETE'});await load();await loadAdmin();setToast('Dish removed')}
    catch(e){setToast((e as Error).message)}
  }
  async function editDish(d:Dish){
    const name=window.prompt('Dish name',d.name)
    if(name===null)return
    const priceText=window.prompt('Price in ₹',String(d.price))
    if(priceText===null)return
    const price=Number(priceText)
    if(name.trim().length<2||!Number.isFinite(price)||price<0){setToast('Enter a valid dish name and price');return}
    const description=window.prompt('Short description',d.description)
    if(description===null)return
    try{
      await request('/api/admin/dishes/'+d.id,{method:'PUT',body:JSON.stringify({...d,name:name.trim(),price,description})})
      await load();await loadAdmin();setToast('Dish updated')
    }catch(e){setToast((e as Error).message)}
  }
  async function toggleAvailability(d:Dish){
    try{await request('/api/admin/dishes/'+d.id,{method:'PUT',body:JSON.stringify({...d,is_available:!d.is_available})});await load();await loadAdmin()}
    catch(e){setToast((e as Error).message)}
  }
  async function addWaste(e:React.FormEvent){
    e.preventDefault()
    try{await request('/api/admin/waste',{method:'POST',body:JSON.stringify({...wasteForm,prepared_portions:Number(wasteForm.prepared_portions),wasted_portions:Number(wasteForm.wasted_portions)})});setWasteForm({dish_name:'',prepared_portions:'',wasted_portions:'',note:''});await loadAdmin();setToast('Waste record saved')}
    catch(e){setToast((e as Error).message)}
  }
  async function addAnnouncement(e:React.FormEvent){
    e.preventDefault()
    try{
      await request('/api/admin/announcements',{method:'POST',body:JSON.stringify({...announcementForm,is_active:true})})
      setAnnouncementForm({title:'',body:''})
      await load()
      await loadAdmin()
      setToast('Announcement published')
    }catch(e){setToast((e as Error).message)}
  }
  async function deleteAnnouncement(id:number){
    try{await request('/api/admin/announcements/'+id,{method:'DELETE'});await load();await loadAdmin();setToast('Announcement deleted')}
    catch(e){setToast((e as Error).message)}
  }
  async function addFoodWaste(e:React.FormEvent){
    e.preventDefault()
    const prepared=Number(foodWasteForm.prepared_portions)
    const sold=Number(foodWasteForm.sold_portions)
    const discarded=Number(foodWasteForm.discarded_portions)
    if(sold+discarded>prepared){setToast('Sold and discarded portions cannot exceed prepared portions');return}
    try{
      await request('/api/admin/food-waste',{method:'POST',body:JSON.stringify({
        ...foodWasteForm,
        prepared_portions:prepared,
        sold_portions:sold,
        discarded_portions:discarded,
        grams_per_portion:Number(foodWasteForm.grams_per_portion),
        cost_per_portion:Number(foodWasteForm.cost_per_portion)
      })})
      setFoodWasteForm({...foodWasteForm,dish_name:'',prepared_portions:'',sold_portions:'',discarded_portions:'',note:''})
      await loadAdmin()
      setToast('Food-waste record saved')
    }catch(e){setToast((e as Error).message)}
  }
  async function deleteFoodWaste(id:number){
    try{await request('/api/admin/food-waste/'+id,{method:'DELETE'});await loadAdmin();setToast('Food-waste record deleted')}
    catch(e){setToast((e as Error).message)}
  }
  function exportFoodWaste(){
    const rows=[['Date','Dish','Prepared','Sold','Discarded','Grams per portion','Cost per portion','Reason','Note'],...foodWasteRecords.map(r=>[r.record_date,r.dish_name,r.prepared_portions,r.sold_portions,r.discarded_portions,r.grams_per_portion,r.cost_per_portion,r.reason,r.note])]
    const csv=rows.map(row=>row.map(value=>`"${String(value??'').replace(/"/g,'""')}"`).join(',')).join('\\r\\n')
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'})
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.href=url;link.download='canteenly-food-waste.csv';link.click()
    URL.revokeObjectURL(url)
  }
  async function markRead(id:number){
    await request(`/api/admin/feedback/${id}/read`,{method:'PATCH'});await loadAdmin()
  }
  async function logout(){try{await request('/api/admin/logout',{method:'POST'})}finally{setLoggedIn(false);setOverview(null);setFoodWasteAnalytics(null)}}
  const fallbackImages=[
    'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=900&q=85',
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=900&q=85',
    'https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=900&q=85',
    'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=900&q=85'
  ]

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><Utensils size={19}/></span><span>canteenly<span className="brand-dot">.</span></span></a>
      <nav className={mobileNav?'nav-links open':'nav-links'}>
        <a href="#menu" onClick={()=>setMobileNav(false)}>Menu</a><a href="#about" onClick={()=>setMobileNav(false)}>Our promise</a><a href="#notices" onClick={()=>setMobileNav(false)}>What's new</a>
      </nav>
      <div className="top-actions"><button className="admin-link" onClick={()=>{setAdminOpen(true);setMobileNav(false)}}><LayoutDashboard size={16}/> Admin</button><button className="mobile-toggle" onClick={()=>setMobileNav(!mobileNav)}><MenuIcon/></button></div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot"/> YOUR CAMPUS, YOUR CANTEEN</div>
          <h1>Good food.<br/><em>Good days.</em></h1>
          <p className="hero-sub">Your campus favourites, all in one place. Find what's cooking, discover something new, and make every meal count.</p>
          <a className="primary-button" href="#menu">Explore today's menu <ArrowRight size={17}/></a>
          <div className="hero-meta"><span><Leaf size={15}/> Less waste, more taste</span><span><Clock3 size={15}/> Freshly updated menu</span></div>
        </div>
        <div className="hero-visual">
          <div className="hero-image-wrap"><img src="https://images.unsplash.com/photo-1547592180-85f173990554?w=1200&q=90" alt="Freshly prepared campus meal"/><div className="image-tag"><span className="tag-dot"/> MADE FRESH TODAY</div></div>
          <div className="floating-note"><span className="note-icon"><Leaf size={18}/></span><span><b>A little greener</b><small>Every meal makes a difference.</small></span></div>
          <div className="hero-number">01 <span> / FRESH START</span></div>
        </div>
      </section>

      <section className="ticker"><span>GOOD FOOD, GOOD MOOD</span><i>✳</i><span>MADE FOR CAMPUS LIFE</span><i>✳</i><span>WASTE LESS, LIVE MORE</span><i>✳</i><span>GOOD FOOD, GOOD MOOD</span></section>

      <section className="menu-section section-wrap" id="menu">
        <div className="section-heading"><div><div className="eyebrow">THE DAILY LINEUP</div><h2>What's <em>cooking?</em></h2></div><p>Simple, satisfying and made to keep you going. Take a look at what's on the menu today.</p></div>
        <div className="menu-toolbar"><div className="category-tabs">{categories.map(c=><button key={c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div><label className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find your favourite..."/></label></div>
        {visible.length===0?<div className="empty-state"><div className="empty-icon"><Utensils/></div><h3>{dishes.length===0?'The menu is getting ready.':'No dishes found.'}</h3><p>{dishes.length===0?'Our canteen team will add today’s dishes soon. Check back in a little while.':'Try another search or category.'}</p></div>:
          <div className="dish-grid">{visible.map((d,i)=><article className="dish-card" key={d.id}><div className="dish-photo"><img src={d.image_url||fallbackImages[i%fallbackImages.length]} alt={d.name}/><span className="dish-category">{d.category}</span></div><div className="dish-info"><div className="dish-title-row"><h3>{d.name}</h3><b>{money(d.price)}</b></div><p>{d.description||'A campus favourite, freshly prepared.'}</p><button className="rate-button" onClick={()=>{setRatingDish(d);setStars(5)}}><Star size={15}/> Rate this dish</button></div></article>)}</div>}
      </section>

      <section className="promise-section" id="about"><div className="promise-inner"><div className="promise-art"><div className="promise-circle"><Leaf size={62}/><span>GOOD<br/>FOOD<br/>FOOTPRINT</span></div><span className="orbit orbit-one"/><span className="orbit orbit-two"/></div><div className="promise-copy"><div className="eyebrow">A BETTER WAY TO EAT</div><h2>Small choices.<br/><em>Big impact.</em></h2><p>Great campus food should be good for you and kinder to the planet. Canteenly brings the menu closer, makes your voice count, and helps our canteen team keep food waste in check.</p><div className="promise-points"><span><Check size={16}/> Your feedback matters</span><span><Check size={16}/> Smarter food planning</span><span><Check size={16}/> A campus that wastes less</span></div></div></div></section>

      <section className="notices-section section-wrap" id="notices"><div className="section-heading"><div><div className="eyebrow">FROM THE CANTEEN TEAM</div><h2>What's <em>new?</em></h2></div><p>Little updates to keep your day running smoothly.</p></div>
        {notices.length===0?<div className="notice-empty"><Megaphone size={20}/> No announcements right now. Check back soon.</div>:<div className="notice-grid">{notices.map(n=><article className="notice-card" key={n.id}><div className="notice-icon"><Megaphone size={19}/></div><div><h3>{n.title}</h3><p>{n.body}</p></div></article>)}</div>}
      </section>

      <section className="feedback-banner"><div><div className="eyebrow light">WE'RE ALL EARS</div><h2>Got a thought?<br/><em>We're listening.</em></h2><p>Your feedback helps make the canteen better for everyone.</p></div><button className="light-button" onClick={()=>setFeedbackOpen(true)}>Share feedback <MessageCircle size={17}/></button></section>
    </main>
    <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Utensils size={17}/></span><span>canteenly<span className="brand-dot">.</span></span></a><span>Made for campus life. Built for a greener tomorrow.</span><span>© {new Date().getFullYear()} Canteenly</span></footer>

    {toast&&<div className="toast"><span>{toast}</span><button onClick={()=>setToast('')}><X size={15}/></button></div>}
    {ratingDish&&<div className="modal-backdrop" onClick={()=>setRatingDish(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setRatingDish(null)}><X/></button><div className="eyebrow">YOUR TAKE MATTERS</div><h2>How was the <em>{ratingDish.name}?</em></h2><p>Give this dish a rating.</p><div className="star-picker">{[1,2,3,4,5].map(s=><button key={s} className={s<=stars?'selected':''} onClick={()=>setStars(s)}><Star fill="currentColor"/></button>)}</div><button className="primary-button full" onClick={submitRating}>Submit rating <ArrowRight size={16}/></button></div></div>}
    {feedbackOpen&&<div className="modal-backdrop" onClick={()=>setFeedbackOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setFeedbackOpen(false)}><X/></button><div className="eyebrow">WE'RE LISTENING</div><h2>Share your <em>thoughts.</em></h2><p>Tell the canteen team what went well or what could be better.</p><textarea value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="Write your feedback..." rows={5}/><button className="primary-button full" disabled={feedback.trim().length<5} onClick={submitFeedback}>Send feedback <ArrowRight size={16}/></button></div></div>}

    {adminOpen&&<div className="admin-overlay"><div className="admin-panel"><div className="admin-header"><div className="brand"><span className="brand-mark"><Utensils size={18}/></span><span>canteenly<span className="brand-dot">.</span></span></div><div className="admin-header-actions">{loggedIn&&<button className="quiet-button" onClick={logout}><LogOut size={15}/> Log out</button>}<button className="icon-button" onClick={()=>setAdminOpen(false)}><X/></button></div></div>
      {!loggedIn?<div className="login-card"><div className="eyebrow">ADMINISTRATION</div><h2>Welcome <em>back.</em></h2><p>Sign in to manage the canteen.</p><form onSubmit={e=>{e.preventDefault();login()}}><label>Username<input value={username} onChange={e=>setUsername(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary-button full">Sign in <ArrowRight size={16}/></button></form></div>:
      <div className="admin-content"><div className="eyebrow">OVERVIEW</div><h2>Your canteen, <em>at a glance.</em></h2>
        <div className="stats-grid">{[{label:'Menu items',value:overview?.dishes??'—'},{label:'Ratings received',value:overview?.ratings??'—'},{label:'Unread feedback',value:overview?.unread_feedback??'—'},{label:'Food waste',value:`${overview?.waste_percent??0}%`}].map(s=><div className="stat-card" key={s.label}><span>{s.label}</span><b>{s.value}</b></div>)}</div>
        <div className="admin-block"><h3>Add a dish</h3><form className="admin-form" onSubmit={addDish}><input placeholder="Dish name" value={dishForm.name} onChange={e=>setDishForm({...dishForm,name:e.target.value})} required/><input placeholder="Price (₹)" type="number" min="0" value={dishForm.price} onChange={e=>setDishForm({...dishForm,price:e.target.value})} required/><select value={dishForm.category} onChange={e=>setDishForm({...dishForm,category:e.target.value})}><option>Breakfast</option><option>Lunch</option><option>Snacks</option><option>Beverages</option></select><input placeholder="Image URL (optional)" value={dishForm.image_url} onChange={e=>setDishForm({...dishForm,image_url:e.target.value})}/><input className="wide" placeholder="Short description" value={dishForm.description} onChange={e=>setDishForm({...dishForm,description:e.target.value})}/><button className="primary-button"><Plus size={16}/> Add dish</button></form></div>
        <div className="admin-block"><h3>Manage menu</h3>{adminDishes.length===0?<p className="muted">No dishes added yet.</p>:adminDishes.map(d=><div className="admin-row" key={d.id}><div><b>{d.name}</b><small>{d.category} · {money(d.price)}</small></div><div className="row-actions"><button className="tiny-button" onClick={()=>editDish(d)}>Edit</button><button className="tiny-button" onClick={()=>toggleAvailability(d)}>{d.is_available?'Available':'Unavailable'}</button><button className="tiny-button danger" onClick={()=>deleteDish(d.id)}>Delete</button></div></div>)}</div>
        <div className="admin-block"><h3>Record food waste</h3><form className="admin-form" onSubmit={addWaste}><input placeholder="Dish name" value={wasteForm.dish_name} onChange={e=>setWasteForm({...wasteForm,dish_name:e.target.value})} required/><input placeholder="Prepared portions" type="number" min="0" value={wasteForm.prepared_portions} onChange={e=>setWasteForm({...wasteForm,prepared_portions:e.target.value})} required/><input placeholder="Wasted portions" type="number" min="0" value={wasteForm.wasted_portions} onChange={e=>setWasteForm({...wasteForm,wasted_portions:e.target.value})} required/><input placeholder="Note (optional)" value={wasteForm.note} onChange={e=>setWasteForm({...wasteForm,note:e.target.value})}/><button className="primary-button">Save waste record</button></form></div>
        <div className="admin-block">
          <h3>Announcements</h3>
          <form className="admin-form" onSubmit={addAnnouncement}>
            <input className="wide" placeholder="Announcement title" value={announcementForm.title} onChange={e=>setAnnouncementForm({...announcementForm,title:e.target.value})} required minLength={3}/>
            <textarea className="wide admin-textarea" placeholder="Announcement details" value={announcementForm.body} onChange={e=>setAnnouncementForm({...announcementForm,body:e.target.value})} required minLength={3}/>
            <button className="primary-button"><Megaphone size={15}/> Publish announcement</button>
          </form>
          {adminAnnouncements.map(n=><div className="admin-row" key={n.id}><div><b>{n.title}</b><small>{n.body}</small></div><button className="tiny-button danger" onClick={()=>deleteAnnouncement(n.id)}>Delete</button></div>)}
          {adminAnnouncements.length===0&&<p className="muted">No active announcements.</p>}
        </div>
        <div className="admin-block food-waste-block">
          <div className="admin-block-heading"><div><h3>Food waste analysis</h3><p className="muted">Track prepared, sold and discarded portions with estimated weight and cost.</p></div><button type="button" className="tiny-button" onClick={exportFoodWaste}>Export CSV</button></div>
          <div className="food-waste-stats">
            <div><span>Discarded portions</span><b>{foodWasteAnalytics?.total_discarded??0}</b></div>
            <div><span>Waste weight</span><b>{foodWasteAnalytics?.waste_kg??0} kg</b></div>
            <div><span>Waste rate</span><b>{foodWasteAnalytics?.waste_percentage??0}%</b></div>
            <div><span>Estimated loss</span><b>{money(foodWasteAnalytics?.estimated_cost_loss??0)}</b></div>
          </div>
          <form className="admin-form food-waste-form" onSubmit={addFoodWaste}>
            <input placeholder="Dish name" value={foodWasteForm.dish_name} onChange={e=>setFoodWasteForm({...foodWasteForm,dish_name:e.target.value})} required minLength={2}/>
            <label className="field-label">Record date<input type="date" value={foodWasteForm.record_date} onChange={e=>setFoodWasteForm({...foodWasteForm,record_date:e.target.value})} required/></label>
            <input aria-label="Prepared portions" placeholder="Prepared portions" type="number" min="1" value={foodWasteForm.prepared_portions} onChange={e=>setFoodWasteForm({...foodWasteForm,prepared_portions:e.target.value})} required/>
            <input aria-label="Sold portions" placeholder="Sold portions" type="number" min="0" value={foodWasteForm.sold_portions} onChange={e=>setFoodWasteForm({...foodWasteForm,sold_portions:e.target.value})} required/>
            <input aria-label="Discarded portions" placeholder="Discarded portions" type="number" min="0" value={foodWasteForm.discarded_portions} onChange={e=>setFoodWasteForm({...foodWasteForm,discarded_portions:e.target.value})} required/>
            <input aria-label="Grams per portion" placeholder="Grams per portion" type="number" min="0.01" step="0.01" value={foodWasteForm.grams_per_portion} onChange={e=>setFoodWasteForm({...foodWasteForm,grams_per_portion:e.target.value})} required/>
            <input aria-label="Cost per portion" placeholder="Cost per portion (₹)" type="number" min="0" step="0.01" value={foodWasteForm.cost_per_portion} onChange={e=>setFoodWasteForm({...foodWasteForm,cost_per_portion:e.target.value})} required/>
            <select value={foodWasteForm.reason} onChange={e=>setFoodWasteForm({...foodWasteForm,reason:e.target.value})}><option>Overproduction</option><option>Low demand</option><option>Preparation error</option><option>Storage issue</option><option>Quality issue</option><option>Other</option></select>
            <input className="wide" placeholder="Notes (optional)" value={foodWasteForm.note} onChange={e=>setFoodWasteForm({...foodWasteForm,note:e.target.value})}/>
            <button className="primary-button">Save analysis record</button>
          </form>
          <div className="analysis-columns">
            <div><h4>Daily waste trend</h4>{!foodWasteAnalytics?.daily_trend.length?<p className="muted">Add records to see trends.</p>:foodWasteAnalytics.daily_trend.slice(-7).map(day=><div className="trend-row" key={day.date}><span>{day.date}</span><div className="trend-track"><i style={{width:`${day.prepared?Math.min(100,day.discarded/day.prepared*100):0}%`}}/></div><b>{day.discarded}</b></div>)}</div>
            <div><h4>Most-wasted dishes</h4>{!foodWasteAnalytics?.top_wasted_dishes.length?<p className="muted">No dish data yet.</p>:foodWasteAnalytics.top_wasted_dishes.slice(0,5).map(d=><div className="trend-row" key={d.dish_name}><span>{d.dish_name}</span><b>{d.discarded_portions} portions</b></div>)}</div>
          </div>
          <h4 className="records-heading">Recent food-waste records</h4>
          {foodWasteRecords.length===0?<p className="muted">No food-waste records yet.</p>:foodWasteRecords.slice(0,12).map(r=><div className="admin-row" key={r.id}><div><b>{r.dish_name} · {r.record_date}</b><small>{r.prepared_portions} prepared · {r.sold_portions} sold · {r.discarded_portions} discarded · {r.reason}</small></div><button className="tiny-button danger" onClick={()=>deleteFoodWaste(r.id)}>Delete</button></div>)}
          <p className="data-note">Estimated loss uses discarded portions × entered cost per portion. Waste weight uses discarded portions × grams per portion.</p>
        </div>
        <div className="admin-block"><h3>Student feedback</h3>{adminFeedback.length===0?<p className="muted">No feedback yet.</p>:adminFeedback.map(f=><div className="feedback-row" key={f.id}><p>{f.message}</p><div><small>{f.category} · {new Date(f.created_at).toLocaleString()}</small>{!f.is_read&&<button className="tiny-button" onClick={()=>markRead(f.id)}>Mark read</button>}</div></div>)}</div>
      </div>}
    </div></div>}
  </div>
}
export default App
