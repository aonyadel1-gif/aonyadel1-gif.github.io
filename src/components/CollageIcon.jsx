// أيقونات «ستيكر مقصوص» — مرسومة بإيد جوه الكود، مفيش مكتبة أيقونات.
// كل مسار مبني على شكل بسيط مقصود (خطوط ٢px، حواف مدوّرة) عشان يبان مقصوص مش مُصدَّر.
const G = {
  home: (
    <>
      <path d="M3.4 11.2c2.6-2.6 5.6-5 8.6-7.4 3.2 2.4 6 5 8.6 7.4" />
      <path d="M5.5 10.1v9.4h13V10.1" />
      <path d="M9.9 19.5v-5.1h4.2v5.1" />
    </>
  ),
  quiz: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M9.3 9.4a2.9 2.9 0 0 1 5.7.9c0 2-2.9 2.1-2.9 3.9" />
      <circle cx="12.1" cy="17.4" r="1.05" fill="currentColor" stroke="none" />
    </>
  ),
  join: (
    <>
      <circle cx="10.2" cy="8.6" r="3.4" />
      <path d="M4.2 19.6c.9-3.5 3.2-5.2 6-5.2 1 0 2 .2 2.8.7" />
      <path d="M17.6 12.4v5.6M14.8 15.2h5.6" />
    </>
  ),
  library: (
    <>
      <path d="M12 6.4C10.5 5 8.4 4.4 5.6 4.4v13.2c2.8 0 4.9.6 6.4 2 1.5-1.4 3.6-2 6.4-2V4.4c-2.8 0-4.9.6-6.4 2z" />
      <path d="M12 6.4v13.2" />
    </>
  ),
  archive: (
    <>
      <rect x="3.8" y="4.6" width="16.4" height="4.4" rx="1.2" />
      <path d="M5.6 9v8.6c0 .9.7 1.6 1.6 1.6h9.6c.9 0 1.6-.7 1.6-1.6V9" />
      <path d="M10 13.2h4" />
    </>
  ),
  more: (
    <>
      <circle cx="5.8" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="18.2" cy="12" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="8.8" />
      <path d="M7.9 12.4l2.9 2.9 5.3-6.1" />
    </>
  ),
  sparkle: (
    <>
      <path d="M11.2 3.6l1.9 4.6 4.6 1.9-4.6 1.9-1.9 4.6-1.9-4.6L4.7 10.1l4.6-1.9z" />
      <path d="M18.2 15.1l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </>
  ),
}

export default function CollageIcon({ name, size = 16 }) {
  const g = G[name] || G.more
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {g}
    </svg>
  )
}
