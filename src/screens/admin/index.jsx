import { FamilyTab } from './family.jsx'
import { FinesTab } from './fines.jsx'
import { GreetingsTab } from './greetings.jsx'
import { BdayTab } from './bday.jsx'
import { BdayPage } from './bdaypage.jsx'
import { PosterAdmin } from '../Admin.jsx'
import { EventsTab, ArchiveTab, PrayersTab, SuggestionsTab, PollsTab } from './tabs1.jsx'
import { MembersProvider, AllTab, YearsTab, DeptsTab, FollowTab, PhotosTab, BirthdaysTab, OverviewTab, GradsTab } from './members.jsx'
import { SiteControlTab, TextsTab, CustomSectionsTab, LinksTab, ServantsTab, DailyTab, FormsTab, BirthdayPostersTab } from './tabs3.jsx'

import { CertA4Tab } from './certA4.jsx'
import { TaskAdminTab, TaskSubmitTab } from './tasks.jsx'
import { QuizTab, QuizUploadTab } from './quizzes.jsx'
import { TrainingTab } from './training.jsx'
import { AttendanceTab } from './attendance.jsx'
import { CountdownsTab } from './countdowns.jsx'
import { VersesTab } from './verses.jsx'
import { LibraryTab } from './library.jsx'
import { StoriesTab } from './stories.jsx'
import { PushCfgTab } from './pushcfg.jsx'
import { BroadcastTab } from './broadcast.jsx'
import { StoriesFeedTab } from './storiesFeed.jsx'
import { GalleryTab } from './gallery.jsx'
import { NumbersTab } from './numbers.jsx'
import { FeaturesTab } from './features.jsx'
import { ServantBoard } from './servantBoard.jsx'
import { FamilyMapTab } from './familyMap.jsx'

const withM = (C) => (p) => (
  <MembersProvider>
    <C {...p} />
  </MembersProvider>
)

export const ADMIN_TABS = {
  over: withM(OverviewTab),
  bd: withM(BirthdaysTab),
  bp: withM(BirthdayPostersTab),
  mp: PosterAdmin,
  cs: CustomSectionsTab,
  yr: withM(YearsTab),
  dp: withM(DeptsTab),
  fu: withM(FollowTab),
  att: withM(AttendanceTab),
  cd: CountdownsTab,
  vs: VersesTab,
  lb: LibraryTab,
  stt: StoriesTab,
  pnc: PushCfgTab,
  all: withM(AllTab),
  bc: withM(BroadcastTab),
  stry: StoriesFeedTab,
  sg: SuggestionsTab,
  pr: PrayersTab,
  ev: EventsTab,
  cp: GreetingsTab,
  bdc: BdayTab,
  bday: BdayPage,
  fn: FinesTab,
  qz: QuizTab,
  qq: QuizUploadTab,
  ar: ArchiveTab,
  pl: PollsTab,
  ph: withM(PhotosTab),
  gal: GalleryTab,
  fam: FamilyTab,
  sv: ServantsTab, ServantsTab,
  dq: DailyTab,
  lk: LinksTab,
  gr: withM(GradsTab),
  set: SiteControlTab,
  txt: TextsTab,
  frm: FormsTab,
  trn: TrainingTab,
  tk: TaskAdminTab,
  tsk: TaskSubmitTab,
  cert: withM(CertA4Tab),
  feat: FeaturesTab,
  num: withM(NumbersTab),
  top: ServantBoard,
  map: withM(FamilyMapTab),
}
