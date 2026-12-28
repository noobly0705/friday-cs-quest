<script setup lang="ts">
import {computed,ref,watch,onMounted,onUnmounted} from 'vue'
import {VueFlow,Background,Controls,type Node,type Edge} from '@xyflow/vue'
import '@xyflow/vue/style.css'
import {skills,modules,totalLevels,levels,key,type Question} from './course'
import {available,day,finish,read,streak,write,reviewResult,nextLesson,type Attempt} from './engine'
import {mergeProgress,normalize,fingerprint} from './merge'
const p=ref(normalize(read(localStorage)));const tab=ref<'map'|'knowledge'|'review'>('map')
const selected=ref(nextLesson(p.value)?.s??skills[0]!.id); let hasChosen=false,initialSync=true; const skill=computed(()=>skills.find(s=>s.id===selected.value)!)
const currentModule=computed(()=>modules.find(m=>m.skills.includes(selected.value))??modules[0]!)
const moduleSkills=computed(()=>skills.filter(s=>currentModule.value.skills.includes(s.id)))
const moduleCount=(id:string)=>{const m=modules.find(x=>x.id===id)!;return m.skills.reduce((n,s)=>n+levels.filter((_,i)=>p.value.passed[key(s,i)]).length,0)}
const moduleTotal=(id:string)=>skills.filter(s=>modules.find(m=>m.id===id)?.skills.includes(s.id)).reduce((n,s)=>n+s.lessons.length,0)
function showModule(id:string){hasChosen=true;const m=modules.find(x=>x.id===id);if(!m)return;selected.value=m.skills[0]!;tab.value='map';result.value=null}
function selectSkill(id:string){hasChosen=true;selected.value=id;tab.value='map';result.value=null}
const error=ref(''); const toast=ref('')
const syncLabel=ref('等待同步'),syncStyle=ref('pending'),lastSync=ref(''),busy=ref(false);let queued=false,timer:ReturnType<typeof setTimeout>|undefined,poll:ReturnType<typeof setInterval>|undefined,lastServerFingerprint=''
function queueSync(ms=450){if(timer)clearTimeout(timer);timer=setTimeout(()=>{void syncNow()},ms)}
async function syncNow(){
 if(busy.value){queued=true;return}
 if(!navigator.onLine){syncLabel.value='离线 · 本地已保存';syncStyle.value='pending';return}
 busy.value=true;syncLabel.value='同步中…';syncStyle.value='pending'
 try{
  const snapshot=normalize(p.value)
  const res=await fetch('/api/progress',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({progress:snapshot}),cache:'no-store',credentials:'same-origin'})
  if(!res.ok)throw Error(String(res.status))
  const data=await res.json();if(!data||!data.progress||typeof data.version!=='number')throw Error('invalid sync response')
  lastServerFingerprint=fingerprint(data.progress)
  const merged=mergeProgress(p.value,data.progress)
  if(fingerprint(merged)!==fingerprint(p.value))p.value=merged
  if(initialSync){initialSync=false;if(!hasChosen&&!active.value){selected.value=nextLesson(p.value)?.s??selected.value}}
  if(fingerprint(merged)!==lastServerFingerprint){queued=true;syncLabel.value='同步中…'}else{syncLabel.value='云端已同步';syncStyle.value='ok';lastSync.value=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}
 }catch(e){syncLabel.value='本地已保存 · 待同步';syncStyle.value='pending'}
 finally{busy.value=false;if(queued){queued=false;queueSync(300)}}
}
const onVisible=()=>{if(document.visibilityState==='visible')queueSync(0)}
const onOffline=()=>{syncLabel.value='离线 · 本地已保存';syncStyle.value='pending'}
const onOnline=()=>queueSync(0)
onMounted(()=>{queueSync(0);window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline);window.addEventListener('focus',onVisible);document.addEventListener('visibilitychange',onVisible);poll=setInterval(onVisible,45000)})
onUnmounted(()=>{if(timer)clearTimeout(timer);if(poll)clearInterval(poll);window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline);window.removeEventListener('focus',onVisible);document.removeEventListener('visibilitychange',onVisible)})
watch(p,()=>{try{write(localStorage,p.value)}catch{error.value='浏览器无法保存进度，请检查隐私或存储设置。'}if(fingerprint(p.value)!==lastServerFingerprint)queueSync()},{deep:true})
const total=computed(()=>Object.values(p.value.passed).filter(Boolean).length)
const due=computed(()=>Object.entries(p.value.wrong).filter(([,v])=>v.due<=day()))
const level=ref(0), active=ref(false), index=ref(0), chosen=ref(-1), checked=ref(false), missed=ref(false), ans=ref<Attempt[]>([]), result=ref<number|null>(null)
const reviewId=ref('')
const questions=computed(()=>skill.value.lessons[level.value])
const current=computed<Question>(()=>questions.value[index.value]!)
const passed=(id:string,i:number)=>!!p.value.passed[key(id,i)]
const unlocked=(id:string,i:number)=>available(p.value,id,i)
const finished=(id:string)=>passed(id,2)
const firstTodo=computed(()=>nextLesson(p.value))
const nextTitle=computed(()=>skills.find(s=>s.id===firstTodo.value?.s)?.title??'')
const stateName=(id:string)=>finished(id)?'已掌握':p.value.skipped[id]?'已跳过':unlocked(id,0)?'可学习':'待解锁'
const nodes=computed<Node[]>(()=>skills.map((s,i)=>({id:s.id,position:{x:18+modules.findIndex(m=>m.skills.includes(s.id))*210,y:20+(modules.find(m=>m.skills.includes(s.id))?.skills.indexOf(s.id)??i)*100},data:{label:s.title+' · '+stateName(s.id)},style:{width:'178px',borderRadius:'16px',border:finished(s.id)?'2px solid #23824a':unlocked(s.id,0)?'2px solid #ef9630':'1px solid #d4d8d0',background:finished(s.id)?'#e3f3e4':unlocked(s.id,0)?'#fff2cc':'#f0f0ec',fontWeight:700,color:'#283b31'},draggable:false})))
const edges:Edge[]=skills.flatMap(s=>s.pre.map(x=>({id:x+'-'+s.id,source:x,target:s.id,animated:false,style:{stroke:'#90a08d',strokeWidth:2}})))
function start(id:string,i:number){if(!unlocked(id,i))return;hasChosen=true;selected.value=id;level.value=i;active.value=true;index.value=0;chosen.value=-1;checked.value=false;missed.value=false;ans.value=[];result.value=null;reviewId.value=''}
function resume(){if(firstTodo.value)start(firstTodo.value.s,firstTodo.value.l)}
function submit(){if(chosen.value<0||checked.value)return;checked.value=true;if(chosen.value!==current.value.answer)missed.value=true}
function retry(){chosen.value=-1;checked.value=false;missed.value=true}
function advance(){if(!checked.value)return;const correct=chosen.value===current.value.answer;ans.value.push({first:correct&&!missed.value,correct,selected:chosen.value});if(reviewId.value){reviewResult(p.value,reviewId.value,correct);active.value=false;toast.value=correct?'复习完成，已更新复习日期。':'待复习记录已保留。';reviewId.value='';return}
if(index.value+1<questions.value.length){index.value++;chosen.value=-1;checked.value=false;missed.value=false}else{result.value=finish(p.value,selected.value,level.value,ans.value);active.value=false}}
function review(id:string){hasChosen=true;const [s,l,i]=id.split(':');if(!s||l===undefined||i===undefined)return;selected.value=s;level.value=Number(l);index.value=Number(i);reviewId.value=id;active.value=true;result.value=null;chosen.value=-1;checked.value=false;missed.value=false;ans.value=[]}
function skip(){p.value.skipped[selected.value]=true;toast.value='已标记跳过，未计入掌握。';if(firstTodo.value)selected.value=firstTodo.value.s}
function copyProgress(){const t='CS Quest 学习进度 '+day()+'\nXP '+p.value.xp+'；通关 '+total.value+'/'+totalLevels+'；连续 '+streak(p.value)+' 天\n'+skills.map(s=>s.title+'：'+levels.map((l,i)=>passed(s.id,i)?l+'✓':l+'未通过').join(' / ')+(p.value.skipped[s.id]?'（跳过）':'')).join('\n')+'\n待复习 '+due.value.length+' 项';navigator.clipboard.writeText(t).then(()=>toast.value='学习进度已复制，可发给星期五。').catch(()=>{toast.value=t})}
</script>
<template>
<header class="top"><a class="brand" href="#" @click.prevent="tab='map'"><span class="brand-icon">F<span>✦</span></span><div>星期五<span class="brand-sub">CS QUEST</span></div></a><div class="stats"><div><b>⚡ {{p.xp}}</b><small>经验值</small></div><div><b>🔥 {{streak(p)}}</b><small>连续学习</small></div><div><b>{{total}}/{{totalLevels}}</b><small>已通关</small></div></div></header>
<main class="layout"><aside class="sidebar"><div class="eyebrow">12 周学习计划</div><h2>你的学习路径</h2><div class="meter"><i :style="{width:(total/totalLevels*100)+'%'}"></i></div><p class="muted small">已上线 {{modules.length}} 个模块 · {{total}} / {{totalLevels}} 小关</p><button @click="tab='map'" :class="{navActive:tab==='map'}">◉ 课程地图</button><button @click="tab='knowledge'" :class="{navActive:tab==='knowledge'}">▤ 知识地图</button><button @click="tab='review'" :class="{navActive:tab==='review'}">↻ 错题复习 <span class="badge">{{due.length}}</span></button><div class="road"><button v-for="m in modules" :key="m.id" :class="{moduleActive:currentModule.id===m.id}" :aria-current="currentModule.id===m.id?'true':undefined" @click="showModule(m.id)"><b>{{m.number}}</b> {{m.title}} <span>{{moduleCount(m.id)}}/{{moduleTotal(m.id)}}</span></button><p>04 系统架构与工程 <span>待上线</span></p><p>05 AI 应用与 Agent <span>待上线</span></p></div><button class="export" @click="copyProgress">复制学习进度</button><p class="fine">学习记录随你的 ChatGPT 账号同步，断网时本地保留。</p></aside>
<section class="content">
<div class="hero"><div><span class="eyebrow">MODULE {{currentModule.number}} · {{currentModule.en}}</span><h1>{{currentModule.title}}</h1><p>{{currentModule.summary}}</p></div><div class="hero-art">⌘<span>{{currentModule.number}}</span></div></div>
<div class="syncbar" role="status"><span :class="['sync-dot',syncStyle]"></span><b>{{syncLabel}}</b><small v-if="lastSync">最近 {{lastSync}}</small><button @click="syncNow" :disabled="busy">↻ 立即同步</button></div><div class="mobile-tabs"><button @click="tab='map'">课程地图</button><button @click="tab='knowledge'">知识地图</button><button @click="tab='review'">错题 {{due.length}}</button></div>
<div class="module-tabs" aria-label="切换模块"><button v-for="m in modules" :key="m.id" :class="{moduleActive:currentModule.id===m.id}" @click="showModule(m.id)"><span>{{m.number}} · {{m.title}}</span><b>{{moduleCount(m.id)}}/{{moduleTotal(m.id)}}</b></button></div>
<div v-if="error" class="alert">{{error}}</div><div v-if="toast" class="notice" role="status" @click="toast=''">{{toast}}</div>
<div v-if="result!==null" class="result"><div class="big-icon">{{result>=4?'★':'↻'}}</div><h2>{{result>=4?'关卡已通过！':'再练一轮就更稳了'}}</h2><p>首次正确率 <b>{{result}}/5 · {{result*20}}%</b> · 当前总 XP {{p.xp}}</p><p>{{result>=4?'新等级已解锁。':'未达到80%；复习错题后再挑战（重试不会重复加分）。'}}</p><div class="result-actions"><button class="secondary" @click="result=null;tab='map'">返回课程地图</button><button v-if="result>=4&&firstTodo" class="primary" @click="resume">继续学习 · {{nextTitle}}</button></div></div>
<template v-else-if="tab==='map'"><div class="section-top"><h2>课程地图 <span>Lesson map</span></h2><button v-if="firstTodo" class="primary compact" @click="resume">继续学习 · {{nextTitle}}</button><span v-else class="state done">已完成当前上线内容</span></div>
<div class="path"><div v-for="(s,i) in moduleSkills" :key="s.id" class="path-row"><div :class="['path-node',finished(s.id)?'done':unlocked(s.id,0)?'ready':'locked']"><span>{{finished(s.id)?'✓':unlocked(s.id,0)?'▶':'🔒'}}</span></div><article class="lesson-card" :class="{selected:selected===s.id}"><button class="lesson-head" @click="selectSkill(s.id)"><span class="unit-num">0{{i+1}}</span><div><h3>{{s.title}} <span>{{s.en}}</span></h3><p>{{s.summary}}</p></div><span class="state" :class="{done:finished(s.id)}">{{stateName(s.id)}}</span></button><div class="prereq">先修：{{s.pre.length?s.pre.map(x=>skills.find(k=>k.id===x)?.title).join('、'):'无，直接开始'}}</div><div class="levels"><div v-for="(l,j) in levels" :key="l" class="level"><button :disabled="!unlocked(s.id,j)" :class="['circle',passed(s.id,j)?'done':unlocked(s.id,j)?'ready':'locked']" @click="start(s.id,j)" :aria-label="s.title+' '+l">{{passed(s.id,j)?'✓':unlocked(s.id,j)?'▶':'🔒'}}</button><b>{{l}}</b><small>{{['Beginner','Intermediate','Advanced'][j]}}</small></div></div><div class="card-foot"><span>首次正确率 ≥ 80% 解锁下一档</span><button v-if="selected===s.id&&!finished(s.id)&&!p.skipped[s.id]&&unlocked(s.id,0)" class="text-btn" @click="skip">跳过知识点</button></div></article></div></div></template>
<template v-else-if="tab==='knowledge'"><div class="section-top"><h2>知识地图 <span>Knowledge map</span></h2></div><p class="muted">连线表示先修关系。点击节点，查看课程对应内容。</p><div class="graph"><VueFlow :nodes="nodes" :edges="edges" :nodes-draggable="false" :nodes-connectable="false" fit-view @node-click="({node})=>selectSkill(node.id)"><Background/><Controls/></VueFlow></div><div class="knowledge-list"><button v-for="s in skills" @click="selectSkill(s.id)" :key="s.id"><b>{{s.title}}</b><span>{{stateName(s.id)}}</span></button></div></template>
<template v-else><div class="section-top"><h2>错题复习 <span>Practice</span></h2></div><p class="muted">优先复习到期错题，间隔 1 / 3 / 7 天。</p><div v-if="!Object.keys(p.wrong).length" class="empty-state">✓ 暂无错题。继续学习吧！</div><div v-for="(w,id) in p.wrong" :key="id" class="review-row"><div><b>{{skills.find(s=>s.id===id.split(':')[0])?.title}} · 第{{Number(id.split(':')[2])+1}}题</b><p>{{w.due<=day()?'今日到期':'计划 '+w.due}}</p></div><button class="primary compact" @click="review(id)">复习</button></div></template>
<footer>本课程为独立学习工具 · 题库版本 1.3 · 云同步 1.1 · 知识地图由 Vue Flow 提供</footer>
</section></main>
<div v-if="active" class="overlay"><section class="quiz" role="dialog" aria-modal="true" aria-label="答题"><div class="quiz-top"><button class="text-btn" @click="active=false">× 退出</button><span>{{skill.title}} · {{reviewId?'错题复习':levels[level]}}</span><b>{{reviewId?'复习':(index+1)+'/5'}}</b></div><div class="meter"><i :style="{width:reviewId?'100%':(index/5*100)+'%'}"></i></div><div class="question-label">{{reviewId?'复习卡':'选择一个答案'}}</div><h2>{{current.q}}</h2><button v-for="(o,i) in current.options" :key="i" :disabled="checked" :class="['option',chosen===i?'chosen':'',checked&&chosen===i?(i===current.answer?'correct':'incorrect'):'']" @click="chosen=i"><span>{{['A','B','C','D'][i]}}</span>{{o}}</button><div v-if="checked" :class="['feedback',chosen===current.answer?'correct':'incorrect']"><b>{{chosen===current.answer?'答对了！':'这道题值得再想一下'}}</b><p>{{current.why}}</p></div><div class="quiz-buttons"><button v-if="!checked" class="primary" :disabled="chosen<0" @click="submit">检查答案</button><template v-else><button v-if="chosen!==current.answer" class="secondary" @click="retry">再试一次</button><button class="primary" @click="advance">{{reviewId?'完成复习':index===4?'查看成绩':'继续'}}</button></template></div><p class="fine">评分只统计首次作答。退出本轮将放弃本轮未结算的答案。</p></section></div>
</template>
