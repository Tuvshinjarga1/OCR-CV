# CV Parser & Filter System

HR менежерүүдэд зориулсан **CV-г автоматаар уншиж, шүүж, шалгаруулдаг** full-stack веб апп. Хэрэглэгч PDF CV-уудаа байршуулахад AI бүтэцтэй мэдээллийг (нэр, утас, имэйл, боловсрол, ажлын туршлага, ур чадвар гэх мэт) гаргаж өгч, олон нөхцөлт шүүлтүүрээр шигшихэд дөхөм болно.

> Бүх UI **Монгол хэлээр** ажиллана.

---

## Технологиуд

| Давхарга | Сонголт |
| --- | --- |
| Frontend | React 19 + TypeScript + Tailwind CSS v4 + shadcn-төст бүрэлдэхүүн |
| Backend | Next.js 16 App Router (API routes, Node.js runtime) |
| PDF унших | `pdf-parse` v2 (PDF.js дээр суурилсан) |
| AI  | `groq-sdk` — `llama-3.3-70b-versatile` |
| Мэдээллийн сан | Локал JSON файл сан (`data/db.json`) + PDF-ууд (`data/pdfs/`) |
| Графикууд | Recharts |
| Toast | sonner |
| Drag & Drop | react-dropzone |
| Excel/CSV экспорт | `xlsx` |
| ZIP экспорт | `jszip` |

> **Мэдээллийн сан:** даалгаварт “localhost” гэж заасны дагуу гадаад DB шаардахгүй, файлд суурилсан хялбар хадгалалтыг ашигласан. Шаардлагатай бол `lib/db.ts`-г SQLite/Postgres руу амархан шилжүүлж болно.

---

## Гол боломжууд

1. **PDF оруулах** — Drag & drop, нэг удаад **50 хүртэл PDF**, файл тус бүрд **10MB** хязгаар, прогресс бар, файл төрлийн шалгалт.
2. **AI извлечение** — Groq LLM ашиглан JSON форматаар:
   - Хувийн мэдээлэл (нэр, утас, имэйл, хаяг, LinkedIn, GitHub)
   - Боловсрол (зэрэг, сургууль, мэргэжил, төгссөн он, GPA)
   - Туршлага (компани, албан тушаал, эхлэх/дуусах огноо, үргэлжилсэн жил, үүрэг)
   - Ур чадвар (техник, зөөлөн, хэл)
   - Нийт туршлагын жил (автомат тооцоолон)
   - Сертификат, товч танилцуулга
3. **Нэр дэвшигчдийн жагсаалт** — Эрэмбэлэгддэг хүснэгт, **20-р хуудаслалт**, мөр дээр дарж дэлгэрэнгүй харах.
4. **Дэвшилтэт шүүлтүүр** — AND/OR логик, туршлагын слайдер, боловсролын зэрэг (Bachelor/Master/PhD), ур чадвар (autocomplete), түлхүүр үг хайлт, байршил, төгссөн оны мужид, ажилласан компаниуд, эрэмбэлэлт. Идэвхтэй шүүлтүүрүүд нь **chip** хэлбэрээр харагдана. “Showing X of Y candidates” тоологч.
5. **Дэлгэрэнгүй харагдац** — Зүүн талд бүтэцлэгдсэн мэдээлэл, баруун талд PDF preview. Шүүлтүүр идэвхтэй үед **Match score** (`Matches X/Y`). Татах, дуртайд авах, тэмдэглэл нэмэх, Shortlist/Reject товчнууд. Засах горимд AI-гийн алдаатай талбарыг засна.
6. **Дашбоард статистик** — Нийт CV, дундаж туршлага, **Top 10 ур чадвар (BarChart)**, **Боловсролын тархалт (PieChart)**, **сүүлийн 14 хоногийн оруулалтын Timeline (LineChart)**.
7. **Экспорт** — Шүүсэн үр дүнг **CSV / Excel (xlsx)** хэлбэрээр, мөн тохирох **PDF файлуудыг ZIP** болгож татах.
8. **UX** — Skeleton ачаалал, хоосон төлвүүд, toast мэдэгдэл, tablet/desktop responsive.

---

## Суулгах заавар

### Шаардлага

- Node.js **20+** (LTS)
- npm 10+

### 1. Хадгалах сан клон хийх

```powershell
git clone <repo-url> ocr-cv
cd ocr-cv
```

### 2. Хамаарлуудыг суулгах

```powershell
npm install
```

### 3. Орчны хувьсагчид

`.env.example` файлыг `.env.local` болгож хуулна:

```powershell
Copy-Item .env.example .env.local
```

`.env.local` дотор Groq API түлхүүрээ оруулна (https://console.groq.com/keys):

```env
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx
# Сонголттой:
# GROQ_MODEL=llama-3.3-70b-versatile
```

> **Анхаар:** Хэрэв `GROQ_API_KEY` оруулахгүй бол систем алдаа өгөхгүй, харин regex-д суурилсан **fallback** извлечениэр ажиллана (зөвхөн нэр/имэйл/утас/линк илрүүлнэ). Бүрэн боломжийг ашиглахын тулд түлхүүрээ оруулахыг зөвлөж байна.

### 4. Хөгжүүлэлтийн серверийг ажиллуулах

```powershell
npm run dev
```

Хөтчөөс [http://localhost:3000](http://localhost:3000) руу нэвтэрнэ.

### 5. Үйлдвэрлэлийн билд

```powershell
npm run build
npm run start
```

---

## Хадгалалтын зохион байгуулалт

Бүх өгөгдөл локал `data/` хавтаст хадгалагдана (`.gitignore`-д орсон):

```
data/
├─ db.json          # бүх нэр дэвшигчдийн бүтэцлэгдсэн мэдээлэл
└─ pdfs/            # эх PDF файлууд ({id}_{filename} форматаар)
```

Сан цэвэрлэхдээ `data/` хавтсыг бүхэлд нь устгана.

---

## Хавтасны бүтэц

```
ocr-cv/
├─ app/
│  ├─ layout.tsx              # Root layout + Sidebar + Toaster
│  ├─ page.tsx                # Дашбоард
│  ├─ upload/page.tsx         # CV оруулах хуудас
│  ├─ candidates/page.tsx     # Нэр дэвшигчдийн жагсаалт
│  ├─ globals.css             # Tailwind v4 + theme tokens
│  └─ api/
│     ├─ upload/route.ts          # POST: PDF боловсруулалт
│     ├─ candidates/route.ts      # GET: жагсаалт
│     ├─ candidates/[id]/route.ts # GET / PATCH / DELETE
│     ├─ candidates/[id]/pdf/...  # GET: эх PDF stream
│     ├─ stats/route.ts           # GET: дашбоардын статистик
│     └─ export/route.ts          # POST: CSV/XLSX/ZIP экспорт
├─ components/
│  ├─ sidebar.tsx
│  ├─ ui.tsx                   # Button, Card, Input, Badge, Skeleton...
│  ├─ upload-dropzone.tsx
│  ├─ candidates-page.tsx      # Жагсаалт + шүүлтүүр + дэлгэрэнгүй
│  └─ dashboard-page.tsx       # Recharts графикууд
├─ lib/
│  ├─ types.ts
│  ├─ db.ts                    # JSON-д суурилсан CRUD
│  ├─ pdf.ts                   # pdf-parse v2 wrapper
│  ├─ groq.ts                  # AI извлечение + fallback
│  └─ utils.ts                 # cn(), highestEducation()...
└─ data/                       # runtime-д үүснэ
```

---

## AI Prompt

`lib/groq.ts` дотор системийн prompt:

> *"Extract structured JSON from this CV text. Return only valid JSON matching the schema. If a field is missing, use null. Calculate total_experience_years from work history dates."*

Хариултыг **JSON-only response_format**-аар хүлээн авч, schema-ийн дагуу normalize хийнэ.

---

## Тэмдэглэл

- PDF preview-г хөтөч өөрөө native `<iframe>`-р үзүүлдэг.
- AI fallback (regex) нь зөвхөн API key байхгүй үед ажиллана.
- ZIP/Excel экспорт нь шүүсэн үр дүнг бүхлээр нь авна.

---

