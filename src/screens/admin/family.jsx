import { CrudTab } from './kit.jsx'

// قائمة "عن الأسرة": الآباء والأمناء والخدام. إضافة وتعديل وحذف من هنا، وبتظهر في صفحة عن الأسرة.
export function FamilyTab() {
  return (
    <CrudTab
      table="family_people"
      order="sort"
      asc
      addLabel="إضافة شخص"
      emptyText="القائمة فاضية. اضغط إضافة شخص."
      imageField="image_path"
      title={(p) => p.name}
      sub={(p) => [p.role, p.sub].filter(Boolean).join(' - ')}
      tag={(p) => (p.kind === 'leader' ? 'أب / أمين' : 'خادم')}
      itemTitle={(p) => p.name}
      fields={[
        { name: 'name', label: 'الاسم', required: true },
        { name: 'kind', label: 'النوع', def: 'servant', type: 'select', options: [['leader', 'أبونا / أمين / أمينة (يظهر فوق)'], ['servant', 'خادم / خادمة']] },
        { name: 'role', label: 'الصفة (مثال: أمين الأسرة، أبونا، خادم)' },
        { name: 'sub', label: 'سطر صغير تحت الاسم (اختياري)' },
        { name: 'sort', label: 'الترتيب (رقم أصغر يظهر أول)', type: 'number' },
        { name: 'image_path', label: 'الصورة', type: 'image', folder: 'people' },
      ]}
      toRow={(v) => ({ name: (v.name ?? '').toString().trim(), kind: v.kind || 'servant', role: (v.role ?? '').toString().trim() || null, sub: (v.sub ?? '').toString().trim() || null, sort: Number(v.sort) || 0 })}
    />
  )
}
