import { CrudTab } from './kit.jsx'
import { GALLERY, oldMedia } from '../../lib/sections.js'

// صور الأسرة: بقت تبويب في لوحة الأمين. الصور القديمة بتظهر هنا للعرض، والصور الجديدة بتتضاف وتتحذف من هنا.
export function GalleryTab() {
  return (
    <div className="stack gap12">
      <CrudTab
        table="gallery_photos"
        order="created_at"
        addLabel="إضافة صورة"
        emptyText="لا توجد صور مضافة بعد. اضغط إضافة صورة."
        imageField="image_path"
        title={(g) => g.caption || 'صورة'}
        itemTitle={(g) => g.caption || 'هذه الصورة'}
        fields={[
          { name: 'image_path', label: 'الصورة', type: 'image', folder: 'gallery', required: true },
          { name: 'caption', label: 'وصف قصير (اختياري)' },
        ]}
        toRow={(v) => ({ caption: (v.caption ?? '').toString().trim() || null })}
      />
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>الصور القديمة ({GALLERY.length})</b>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {GALLERY.map((g) => (
            <img key={g} src={oldMedia(g)} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 }} />
          ))}
        </div>
      </section>
    </div>
  )
}
