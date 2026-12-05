import Pic01 from '../assets/Brewcha/Brewcha_pic01.jpg'
import Pic02 from '../assets/Brewcha/Brewcha_pic02.jpg'
import Pic03 from '../assets/Brewcha/Brewcha_pic03.jpg'
import { contentTokens } from '../utils/windowContentTheme'

const META = [
  { label: 'Timeline', value: '09/2025 – 11/2025' },
  { label: 'Project Type', value: 'Entrepreneurship Project (PNU)' },
  { label: 'Category', value: 'Interactive Beverage Workshop' },
  { label: 'Role', value: 'Product Manager & Designer' },
]

const META_KEY = 'text-[10px] font-medium uppercase tracking-[0.12em] text-gray-400 mb-1'
const META_VAL = 'text-[13px] font-medium text-gray-900'

const BODY = 'text-[15px] leading-[1.8] tracking-[0.01em] text-gray-600 text-left'


export default function BrewchaContent({ uiTheme = 'light' }) {
  const T = contentTokens(uiTheme)
  return (
    <div
      className={`pointer-events-auto h-full overflow-y-auto overflow-x-hidden text-left font-sans antialiased ${T.surface} ${T.text} ${T.scrollRoot} ${T.contentProse}`}
    >
      {/* ── 1. Identity header + narrative ── */}
      <section className="px-6 pt-8 pb-24 sm:px-10">
        <div className="mx-auto max-w-[1200px]">
          {/* Header + pill */}
          <div className="flex flex-wrap items-center justify-start gap-3 text-left">
            <h1 className="text-[36px] font-bold leading-tight tracking-tight text-gray-900">
              BrewCha
            </h1>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold ${T.pillDefault}`}
            >
              Concept Case Study
            </span>
          </div>

          <div className="border-b border-gray-100 pb-8" />

          {/* Metadata grid */}
          <div className="pt-8">
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 text-left md:grid-cols-4 md:gap-y-10">
              {META.map(({ label, value }) => (
                <div key={label}>
                  <p className={META_KEY}>{label}</p>
                  <p className={META_VAL}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-b border-gray-100 pt-8" />

          {/* Narrative */}
          <div className="pt-10">
            <div className={`relative mx-auto max-w-[800px] space-y-6 ${BODY}`}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400">01. The Challenge</p>
            <h2 className="text-[28px] font-bold leading-[1.2] tracking-tight text-gray-900">
              What if making the drink was just as exciting as drinking it?
            </h2>
            <p>
              For many people, visiting a café is about convenience: ordering a drink, picking it up, and heading out. But this familiar grab-and-go experience leaves little room for those who enjoy experimenting with flavors and being part of the creative process.
            </p>
            <p>To explore this, we surveyed 81 respondents and found that:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li><strong className="font-semibold text-gray-900">77%</strong> felt that current café experiences had become repetitive.</li>
              <li><strong className="font-semibold text-gray-900">67%</strong> expressed a strong interest in making their own drinks from scratch.</li>
            </ul>
            <p>
              These findings revealed an opportunity to rethink the traditional café experience and give customers a more active role in it.
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 pt-10">02. The Solution</p>
            <h2 className="text-[28px] font-bold leading-[1.2] tracking-tight text-gray-900">Don&apos;t just order it. Create it.</h2>
            <p>
              We created <strong className="font-semibold text-gray-900">Brewcha Studio</strong>, an interactive beverage workshop that transforms making a drink into an experience of its own.
            </p>
            <p>
              Rather than simply ordering from a menu, customers take an active role in creating their drinks, from choosing ingredients to preparing and personalizing their final creation.
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 pt-6">2.1 The Experience</p>
            <p>The experience was designed around four main touchpoints:</p>
            <p className="text-[15px] font-semibold text-gray-900">01. Build Your Drink</p>
            <p>
              Customers begin at a touchscreen interface where they create their own drink recipes. I designed UI features such as &quot;Brewcha&apos;s Favorite&quot; tags to guide their choices and help reduce decision fatigue.
            </p>
            <p className="text-[15px] font-semibold text-gray-900">02. Make It Yours</p>
            <p>
              Once their recipe is ready, customers head to the Sticker Bar to personalize their cups using Brewcha&apos;s sticker collection.
            </p>
            <p className="text-[15px] font-semibold text-gray-900">03. Get Hands-On</p>
            <p>
              Customers move to their assigned stations, equipped with an apron, pre-portioned ingredients, specialized tools, and an instruction card to guide them through preparing their drinks.
            </p>
            <p className="text-[15px] font-semibold text-gray-900">04. Capture Your Creation</p>
            <p>
              After preparing their drinks, customers can enjoy their creations and capture photos to share their experience.
            </p>
            <p>
              To move beyond the idea, we executed a live prototype to test the concept and experience with real users.
            </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. Compact portrait grid (gallery only) ── */}
      <section className="relative overflow-x-visible py-16 px-4 sm:px-8">
        <div className="relative mx-auto max-w-3xl overflow-visible">
          <div
            className="relative z-10 grid h-[min(46vh,400px)] grid-cols-2 grid-rows-2 gap-2 sm:h-[min(150vh,600px)] sm:gap-3"
          >
            <div className="col-start-1 row-start-1 row-span-2 min-h-0">
              <div className="h-full min-h-0 overflow-hidden rounded-2xl border border-gray-100 shadow-md">
                <img
                  src={Pic02}
                  alt=""
                  className="h-full w-full object-cover object-center"
                  draggable={false}
                  width={1200}
                  height={1600}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
            <div className="col-start-2 row-start-1 min-h-0 overflow-hidden rounded-2xl border border-gray-100 shadow-md">
              <img
                src={Pic03}
                alt=""
                className="h-full w-full object-cover"
                draggable={false}
                width={1200}
                height={1600}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="col-start-2 row-start-2 min-h-0 overflow-hidden rounded-2xl border border-gray-100 shadow-md">
              <img
                src={Pic01}
                alt=""
                className="h-full w-full object-cover"
                draggable={false}
                width={1200}
                height={1600}
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
