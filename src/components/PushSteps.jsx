// خطوات تفعيل الإشعارات: ٣ مربعات قصيرة بأيقونات بدل كلام طويل.
// كل جهاز له خطواته: أندرويد مثبّت، أندرويد من المتصفح، آيفون، ومتصفح جوه تطبيق تاني (واتساب).
// الأيقونات من نفس أيقونات التطبيق (SVG) عشان تطلع زي ما هي على أي موبايل.
import { useStore } from '../lib/store.jsx'
import { Icon } from './ui.jsx'
import '../styles/pushsteps.css'

const STEPS = {
  on: [
    ['bell', 'pushS_on_1'],
    ['check', 'pushS_on_2'],
    ['bell', 'pushS_on_3'],
  ],
  ios: [
    ['share', 'pushS_ios_1'],
    ['home', 'pushS_ios_2'],
    ['bell', 'pushS_ios_3'],
  ],
  install: [
    ['more', 'pushS_ins_1'],
    ['home', 'pushS_ins_2'],
    ['bell', 'pushS_ins_3'],
  ],
  inapp: [
    ['more', 'pushS_ina_1'],
    ['share', 'pushS_ina_2'],
    ['bell', 'pushS_ina_3'],
  ],
  blocked: [
    ['gear', 'pushS_blk_1'],
    ['shield', 'pushS_blk_2'],
    ['bell', 'pushS_blk_3'],
  ],
}

export default function PushSteps({ mode = 'on' }) {
  const { t } = useStore()
  const list = STEPS[mode] || STEPS.on
  return (
    <ol className="psteps3">
      {list.map(([ico, key], i) => (
        <li key={key}>
          <span className="pstepn">{i + 1}</span>
          <span className="pstepi" aria-hidden="true">
            <Icon name={ico} />
          </span>
          <span className="pstept">{t(key)}</span>
        </li>
      ))}
    </ol>
  )
}
