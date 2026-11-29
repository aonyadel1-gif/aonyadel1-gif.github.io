import { useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { CertTool } from './certs.jsx'
import { CrudTab, FormDialog, Item, Btn, Tag, Loading, useTable, ask, cairoDay, dt } from './kit.jsx'

const EK = { meeting: 'اجتماع', trip: 'رحلة', carnival: 'كرنفال', day: 'يوم أسرة', service: 'خدمة', other: 'أخرى' }
const opt = (o) => Object.entries(o)

export function EventsTab() {
  const today = cairoDay()
  return (
    <CrudTab
      table="events"
      order="event_date"
      asc
      addLabel="فعالية جديدة"
      emptyText="لا توجد فعاليات. أضف أول فعالية."
      title={(e) => e.title}
      tag={(e) => (
        <>
          <Tag>{EK[e.kind] || 'أخرى'}</Tag>
          {(e.end_date || e.event_date) < today && <Tag tone="bad">انتهت (مخفية)</Tag>}
        </>
      )}
      sub={(e) => [e.event_date + (e.end_date && e.end_date !== e.event_date ? ' → ' + e.end_date : ''), (e.event_time ? '⏳ ' + e.event_time : '⚠️ بدون ميعاد (العداد مش دقيق)'), e.place].filter(Boolean).join(' • ')}
      sort={(a, b) => {
        const au = (a.end_date || a.event_date) >= today
        const bu = (b.end_date || b.event_date) >= today
        if (au !== bu) return au ? -1 : 1
        return au ? a.event_date.localeCompare(b.event_date) : b.event_date.localeCompare(a.event_date)
      }}
      fields={[
        { name: 'title', label: 'العنوان', required: true, ph: 'اجتماع الأسرة الأسبوعي' },
        { name: 'title_en', label: 'العنوان بالإنجليزي (اختياري)' },
        { name: 'kind', label: 'النوع', type: 'select', options: opt(EK), def: 'meeting' },
        { name: 'event_date', label: 'التاريخ', type: 'date', required: true },
        { name: 'end_date', label: 'حتى تاريخ (إن زاد عن يوم)', type: 'date' },
        { name: 'event_time', label: '⏳ ميعاد البداية (بيشغّل العداد التنازلي)', type: 'time', hint: 'اختار الساعة (مثلاً 18:00) وهيظهر عداد تنازلي للفعالية في الرئيسية وصفحة الفعاليات. من غير ميعاد العداد بيعد لبداية اليوم بس.' },
        { name: 'place', label: 'المكان' },
        { name: 'place_en', label: 'المكان بالإنجليزي (اختياري)' },
        { name: 'details', label: 'تفاصيل', type: 'textarea' },
        { name: 'details_en', label: 'التفاصيل بالإنجليزي (اختياري)', type: 'textarea' },
      ]}
      toRow={(v) => {
        const row = {}
        ;['title', 'kind', 'event_date', 'end_date', 'event_time', 'place', 'details', 'title_en', 'place_en', 'details_en'].forEach((k) => {
          row[k] = (v[k] ?? '').toString().trim() || null
        })
        row.title = v.title.trim()
        row.kind = v.kind || 'meeting'
        if (row.end_date && row.end_date < row.event_date) throw new Error('تاريخ النهاية قبل تاريخ البداية')
        return row
      }}
    />
  )
}

function QuizResults() {
  const { rows, loading, error, reload } = useTable('quiz_results', { order: 'score', asc: false })
  const l = [...rows].sort((a, b) => b.score - a.score || (a.seconds ?? 9e9) - (b.seconds ?? 9e9))
  async function del(id) {
    if (!(await ask('حذف هذه النتيجة؟ سيستطيع صاحبها الامتحان مرة أخرى.'))) return
    const { error: e } = await supabase.from('quiz_results').delete().eq('id', id)
    if (e) return window.alert(e.message)
    reload()
  }
  return (
    <section className="stack gap8">
      <p className="eyebrow" style={{ margin: '8px 0 0' }}>🏅 نتايج امتحان سفر التثنية ({l.length} مشارك)</p>
      <Loading loading={loading} error={error} />
      {l.map((x, i) => (
        <div key={x.id} className="card row between" style={{ padding: 12, gap: 8 }}>
          <span className="small" style={{ flex: 1 }}>
            {i + 1}{i === 0 ? ' 🥇' : i === 1 ? ' 🥈' : i === 2 ? ' 🥉' : ''} <b>{x.name}</b> · {x.score}/{x.total}
            {x.score_mcq != null ? ` (اختيار ${x.score_mcq}/15، صح وغلط ${x.score_tf}/15)` : ''}
            {x.seconds != null ? ` · ${Math.floor(x.seconds / 60)}:${('0' + (x.seconds % 60)).slice(-2)}` : ''}
          </span>
          <Btn onClick={() => del(x.id)}>حذف</Btn>
        </div>
      ))}
    </section>
  )
}

export function CompsTab() {
  return (
    <CrudTab
      table="competitions"
      addLabel="مسابقة جديدة"
      emptyText="لا توجد مسابقات بعد. أضف أول مسابقة."
      imageField="image_path"
      title={(c) => c.title}
      tag={(c) => <Tag tone={c.status === 'closed' ? 'bad' : 'ok'}>{c.status === 'closed' ? 'انتهت' : 'مفتوحة'}</Tag>}
      sub={(c) => [c.prize && 'الجايزة: ' + c.prize, c.deadline && 'آخر موعد: ' + c.deadline, c.winners && 'الفائزين: ' + c.winners].filter(Boolean).join(' • ')}
      fields={[
        { name: 'title', label: 'اسم المسابقة', required: true },
        { name: 'title_en', label: 'الاسم بالإنجليزي (اختياري)' },
        { name: 'description', label: 'الوصف والشروط', type: 'textarea', rows: 4 },
        { name: 'description_en', label: 'الوصف بالإنجليزي (اختياري)', type: 'textarea', rows: 4 },
        { name: 'prize', label: 'الجايزة' },
        { name: 'deadline', label: 'آخر موعد', type: 'date' },
        { name: 'link', label: 'رابط المشاركة (اختياري، https://)', type: 'url', dir: 'ltr' },
        { name: 'status', label: 'الحالة', type: 'select', options: [['open', 'مفتوحة'], ['closed', 'انتهت']], def: 'open' },
        { name: 'winners', label: 'الفائزون (إن انتهت)' },
        { name: 'image_path', label: 'صورة المسابقة (اختياري)', type: 'image', folder: 'competitions' },
      ]}
      toRow={(v) => {
        const lk = (v.link || '').trim()
        if (lk && !/^https?:\/\//i.test(lk)) throw new Error('الرابط لازم يبدأ بـ https://')
        const n = (k) => (v[k] ?? '').toString().trim() || null
        return {
          title: v.title.trim(), description: n('description'), title_en: n('title_en'), description_en: n('description_en'),
          prize: n('prize'), deadline: n('deadline'), link: lk || null, status: v.status || 'open', winners: n('winners'),
        }
      }}
      extra={(c, reload) => (
        <Btn
          onClick={async () => {
            const { error } = await supabase.from('competitions').update({ status: c.status === 'closed' ? 'open' : 'closed' }).eq('id', c.id)
            if (error) return window.alert(error.message)
            reload()
          }}
        >
          {c.status === 'closed' ? 'افتحها' : 'اقفلها'}
        </Btn>
      )}
      header={<><CertTool /><QuizResults /></>}
    />
  )
}

export function ArchiveTab() {
  return (
    <CrudTab
      table="archive_items"
      order="year"
      addLabel="إضافة للأرشيف"
      emptyText="الأرشيف فاضي. أضف أول ذكرى."
      imageField="image_path"
      title={(a) => a.title}
      tag={(a) => <Tag>{a.year}</Tag>}
      sub={(a) => a.description?.slice(0, 90)}
      fields={[
        { name: 'title', label: 'العنوان', required: true, ph: 'رحلة الدير 2025' },
        { name: 'title_en', label: 'العنوان بالإنجليزي (اختياري)' },
        { name: 'year', label: 'السنة', type: 'number', required: true, min: 2000, max: 2100, def: new Date().getFullYear() },
        { name: 'description', label: 'وصف قصير', type: 'textarea' },
        { name: 'description_en', label: 'الوصف بالإنجليزي (اختياري)', type: 'textarea' },
        { name: 'image_path', label: 'الصورة', type: 'image', folder: 'archive' },
      ]}
      toRow={(v) => {
        const n = (k) => (v[k] ?? '').toString().trim() || null
        return { title: v.title.trim(), year: +v.year, description: n('description'), title_en: n('title_en'), description_en: n('description_en') }
      }}
    />
  )
}

export function PrayersTab() {
  const { rows, loading, error, reload } = useTable('prayers')
  const [f, setF] = useState('new')
  const nNew = rows.filter((p) => p.status === 'new').length
  const c = { new: nNew, prayed: rows.length - nNew, all: rows.length }
  const l = rows.filter((p) => f === 'all' || p.status === f)
  return (
    <div className="stack gap12">
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        {[['new', 'جديدة'], ['prayed', 'تمت الصلاة'], ['all', 'الكل']].map(([k, lab]) => (
          <button key={k} type="button" className={'chip' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{lab} ({c[k]})</button>
        ))}
      </div>
      <p className="small muted" style={{ margin: 0 }}>تظهر هذه الطلبات لك ولأبينا فقط، ولا تظهر في التطبيق.</p>
      <Loading loading={loading} error={error} />
      {!loading && !l.length && <p className="small muted">لا توجد طلبات هنا.</p>}
      {l.map((p) => (
        <Item
          key={p.id}
          title={p.name || 'بدون اسم'}
          tag={<span className="small muted"> {dt(p.created_at)}</span>}
          actions={
            <>
              <Btn onClick={async () => { await supabase.from('prayers').update({ status: p.status === 'new' ? 'prayed' : 'new' }).eq('id', p.id); reload() }}>{p.status === 'prayed' ? 'رجّعه جديد' : '🙏 تمت الصلاة'}</Btn>
              <Btn onClick={async () => { if (await ask('حذف طلب الصلاة نهائياً؟')) { await supabase.from('prayers').delete().eq('id', p.id); reload() } }}>حذف</Btn>
            </>
          }
        >
          <div style={{ whiteSpace: 'pre-wrap' }} className="small">{p.body}</div>
        </Item>
      ))}
    </div>
  )
}

export function SuggestionsTab() {
  return (
    <CrudTab
      table="suggestions"
      fields={[]}
      emptyText="لا توجد اقتراحات بعد."
      title={(s) => (s.body.length > 60 ? s.body.slice(0, 60) + '…' : s.body)}
      itemTitle={() => 'هذا الاقتراح'}
      sub={(s) => dt(s.created_at)}
      extra={(s) => <span className="small" style={{ whiteSpace: 'pre-wrap' }}>{s.body.length > 60 ? s.body : ''}</span>}
    />
  )
}

export function PollsTab() {
  const polls = useTable('polls')
  const opts = useTable('poll_options', { order: 'sort', asc: true })
  const votes = useTable('poll_votes', { order: 'created_at', limit: 10000 })
  const [dlg, setDlg] = useState(null)
  const reloadAll = () => { polls.reload(); opts.reload(); votes.reload() }

  const done = async (p) => {
    if (p.error) throw p.error
    reloadAll()
  }
  const guard = async (fn) => {
    try { await fn() } catch (e) { window.alert(e.message || e) }
  }

  return (
    <div className="stack gap12">
      <Btn kind="p" onClick={() => setDlg({ kind: 'poll' })}>＋ تصويت جديد</Btn>
      <Loading loading={polls.loading} error={polls.error} />
      {polls.rows.filter((q) => q.slug !== 'quiz-deuteronomy').map((q) => {
        const os = opts.rows.filter((o) => o.poll_id === q.id)
        const vs = votes.rows.filter((x) => x.poll_id === q.id)
        const tot = vs.length
        const cnt = (id) => vs.filter((x) => x.option_id === id).length
        const mx = Math.max(0, ...os.map((o) => cnt(o.id)))
        const cl = q.status === 'closed'
        return (
          <Item
            key={q.id}
            title={q.question}
            tag={<Tag tone={cl ? 'bad' : 'ok'}>{cl ? 'مقفول' : 'شغال'}</Tag>}
            sub={`إجمالي الأصوات: ${tot}${q.slug ? ' • ' + q.slug : ''}`}
            actions={
              <>
                <Btn onClick={() => guard(async () => done(await supabase.from('polls').update({ status: cl ? 'open' : 'closed' }).eq('id', q.id)))}>{cl ? 'افتحه' : 'اقفله'}</Btn>
                <Btn onClick={() => setDlg({ kind: 'poll', row: q })}>تعديل</Btn>
                <Btn onClick={() => guard(async () => { if (await ask('تصفير كل الأصوات؟ لا يمكن التراجع عن ذلك.')) await done(await supabase.from('poll_votes').delete().eq('poll_id', q.id)) })}>تصفير الأصوات</Btn>
                {q.slug !== 'quiz-deuteronomy' && q.slug !== 'welcome-day' && <Btn onClick={() => guard(async () => { if (await ask('حذف التصويت وكل أصواته؟')) await done(await supabase.from('polls').delete().eq('id', q.id)) })}>حذف</Btn>}
              </>
            }
          >
            {os.map((o) => {
              const n = cnt(o.id)
              const pc = tot ? Math.round((n * 100) / tot) : 0
              return (
                <div key={o.id} style={{ position: 'relative', padding: '8px 10px', border: '1px solid var(--line)', borderRadius: 10, overflow: 'hidden' }}>
                  <i style={{ position: 'absolute', inset: '0 0 0 auto', width: pc + '%', background: 'rgba(200,150,46,.22)' }} />
                  <div className="row between" style={{ position: 'relative', gap: 6 }}>
                    <span className="small"><b>{o.label}</b>{o.place ? ' · ' + o.place : ''}{n && n === mx ? ' 🏆' : ''}</span>
                    <span className="small"><b>{n} ({pc}%)</b></span>
                  </div>
                  {q.slug !== 'quiz-deuteronomy' && (
                    <div className="row gap8" style={{ position: 'relative', marginTop: 6 }}>
                      <Btn onClick={() => setDlg({ kind: 'opt', row: o })}>تعديل</Btn>
                      <Btn onClick={() => guard(async () => { if (await ask('حذف الاختيار وأصواته؟')) await done(await supabase.from('poll_options').delete().eq('id', o.id)) })}>حذف</Btn>
                    </div>
                  )}
                </div>
              )
            })}
            {q.slug !== 'quiz-deuteronomy' && <Btn onClick={() => setDlg({ kind: 'opt', poll: q, count: os.length })}>＋ إضافة اختيار</Btn>}
            {q.slug === 'quiz-deuteronomy' && <p className="small muted" style={{ margin: 0 }}>الزر بالأعلى يفتح أو يغلق امتحان سفر التثنية للأعضاء.</p>}
          </Item>
        )
      })}
      {dlg?.kind === 'poll' && (
        <FormDialog
          title={dlg.row ? 'تعديل التصويت' : 'تصويت جديد'}
          initial={dlg.row ? { ...dlg.row, closes: dlg.row.closes_at ? String(dlg.row.closes_at).slice(0, 10) : '' } : {}}
          fields={[
            { name: 'question', label: 'السؤال', required: true },
            { name: 'description', label: 'وصف قصير' },
            { name: 'kind', label: 'نوع التصويت', type: 'select', options: [['four', 'أربع اختيارات'], ['tf', 'صح / غلط']], def: 'four', show: () => !dlg.row },
            { name: 'o1', label: 'الاختيار 1', show: (v) => !dlg.row && v.kind !== 'tf' },
            { name: 'o2', label: 'الاختيار 2', show: (v) => !dlg.row && v.kind !== 'tf' },
            { name: 'o3', label: 'الاختيار 3', show: (v) => !dlg.row && v.kind !== 'tf' },
            { name: 'o4', label: 'الاختيار 4', show: (v) => !dlg.row && v.kind !== 'tf' },
            { name: 'status', label: 'الحالة', type: 'select', options: [['open', 'شغال'], ['closed', 'مقفول']], def: 'open' },
            { name: 'closes', label: 'يقفل تلقائي في (اختياري)', type: 'date' },
          ]}
          onSave={async (v) => {
            const row = { question: v.question.trim(), description: (v.description || '').trim() || null, status: v.status || 'open', closes_at: v.closes ? new Date(v.closes + 'T23:59:59').toISOString() : null }
            if (dlg.row) return done(await supabase.from('polls').update(row).eq('id', dlg.row.id))
            const labels = v.kind === 'tf' ? ['صح', 'غلط'] : [v.o1, v.o2, v.o3, v.o4].map((x) => (x || '').trim())
            if (v.kind !== 'tf' && labels.some((x) => !x)) throw new Error('اكتب الاختيارات الأربعة كلها')
            const r = await supabase.from('polls').insert(row).select().single()
            if (r.error) throw r.error
            const o = await supabase.from('poll_options').insert(labels.map((label, i) => ({ poll_id: r.data.id, label, sort: i + 1 })))
            if (o.error) { await supabase.from('polls').delete().eq('id', r.data.id); throw o.error }
            await done({})
          }}
          onClose={() => setDlg(null)}
        />
      )}
      {dlg?.kind === 'opt' && (
        <FormDialog
          title={dlg.row ? 'تعديل الاختيار' : 'اختيار جديد'}
          initial={dlg.row || {}}
          fields={[{ name: 'label', label: 'الاسم', required: true }, { name: 'place', label: 'المكان' }]}
          onSave={async (v) => {
            const ro = { label: v.label.trim(), place: (v.place || '').trim() || null }
            await done(dlg.row ? await supabase.from('poll_options').update(ro).eq('id', dlg.row.id) : await supabase.from('poll_options').insert({ ...ro, poll_id: dlg.poll.id, sort: (dlg.count || 0) + 1 }))
          }}
          onClose={() => setDlg(null)}
        />
      )}
    </div>
  )
}
