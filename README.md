# UniHub | دليل البرومبتات

## تشغيل التطبيق محليًا

من جذر المشروع في PowerShell على Windows، استخدم PostgreSQL 18 (أدوات السيرفر ومنها `initdb`)، وuv، وNode.js مع npm. النسخ المستخدمة موجودة في [سجل التشغيل](docs/PROGRESS.md). السكربت بيعمل قاعدة مستقلة على الجهاز وبيولّد كلمات سر محلية في `.env`. لو PostgreSQL في مسار مختلف، مرّر `-PgBin 'D:\PostgreSQL\18\bin'` للسكربت.

```powershell
uv sync --locked --python 3.11
npm.cmd --prefix web ci
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/database.ps1
uv run --locked alembic upgrade head
uv run --locked python -m api.seed
uv run --locked python -m api.seed
uv run --locked uvicorn api.main:app --host 127.0.0.1 --port 8000
```

في طرفية تانية من نفس المجلد شغّل `npm.cmd --prefix web run dev` وافتح [UniHub](http://127.0.0.1:5173). سجّل بحساب طالب جديد أو استخدم حسابات الديمو. هتلاقي كلمة سر الديمو تحت `UNIHUB_SEED_PASSWORD` في `.env` على جهازك.

| الحساب | الصفحة بعد الدخول |
|---|---|
| `salma@unihub.example` أو `omar@unihub.example` | `/dashboard` |
| `admin@unihub.example` | `/admin` |

جرّب العربي والوضع الداكن واعمل تحديث للصفحة، وبعدها اخرج وادخل بالدور التاني. تقدر تراجع [حالة الـAPI](http://127.0.0.1:8000/api/v1/health) و[اتصال قاعدة البيانات](http://127.0.0.1:8000/api/v1/health/db). لإيقاف الديمو اضغط Ctrl+C في طرفيتي الويب والـAPI وشغّل سكربت قاعدة البيانات بنفس الأمر مع `-Stop`. إعادة التشغيل بتحافظ على البيانات.

### ديمو مكتبة P03

بعد تشغيل التطبيق وتحديث قاعدة البيانات، ادخل بحساب المشرف وافتح **Resources → Add resource**. اختار `CS301` و**Independent source**، وارفع [PDF فريق UniHub التجريبي](examples/p03-circular-wait.pdf). اكتب في بيانات المصدر إنه مثال اصطناعي من الفريق، واختار الإنجليزية. اعمل **Create draft**، افتح الصفحة التانية وراجع النص والموضوعات. دوس **Approve version 1** وبعدها **Publish version 1**.

ادخل بحساب طالب وافتح **Library**. اختار `CS301` وابحث عن `Circular wait`. افتح نتيجة الصفحة ٢، اعمل تحديث للرابط، وجرّب عرض النص وحفظ الصفحة. لو سمحت بالتنزيل وقت رفع الملف، هيظهر زر تنزيل الـPDF.

المعالجة بتبدأ من الـAPI بعد رفع الملف. لو الـAPI وقف قبل تشغيل مهمة في الطابور، شغّل `uv run --locked python -m api.library_processing` في نفس وضع قاعدة البيانات، أو اختار إعادة الاستخراج من شاشة المراجعة. لإعادة إنشاء ملف الديمو من البيانات الاصطناعية شغّل `uv run --locked python scripts/make_library_demo.py`.

### ديمو مساعد القارئ P04

شغّل `uv run --locked alembic upgrade head`، وقبل تشغيل الـAPI في نفس الطرفية اختار
`$env:UNIHUB_PROVIDER_MODE = "extractive"`. الوضع ده محلي وبيختار جمل من النص المعتمد، وبيشرح تراكيب محدودة بالعربي وبيحتفظ بالنص الأصلي لو الترجمة مش متاحة. لو السيرفر شغّال، أعد تشغيله عشان يقرأ الإعداد.

بعد نشر ملف P03 افتح صفحة ٢ كطالب، حدّد جملة واكتب «يعني إيه Circular Wait في المثال ده؟». افتح المحادثة بالكامل وارجع للقارئ، وروح لصفحة ١ واضغط على مصدر الإجابة عشان ترجع لصفحة ٢. جرّب سؤال `What is the optimal CPU time quantum?` عشان تشوف رد نقص الأدلة.

الوضع الافتراضي `unavailable` بيعرض مقتطفات البحث لما يلاقي نص مناسب. لو عندك Ollama شغّال على الجهاز على بورت 11434 وموديل محلي بيدعم JSON Schema، اختار `ollama` واكتب اسم الموديل في `UNIHUB_GENERATOR_MODEL`. راجع [حالة الملفات والاستخراج والتوليد](http://127.0.0.1:8000/api/v1/health/assistant) و[تفاصيل الواجهة](docs/06-API.md#p04-implemented-contracts).

### ديمو الملاحظات الخاصة P05

من إجابة فيها مصدر في ديمو P04، اضغط **حفظ كملاحظة**. راجع العنوان ونص الإجابة والمصدر. لو غيّرت العنوان، اضغط **حدّث المعاينة** وراجع النسخة الجديدة. جرّب **إلغاء** أو `Escape`، وبعدها افتح المعاينة واضغط **تأكيد الحفظ**. افتح **ملاحظاتي** بعد تسجيل الدخول من جديد واضغط رابط المصدر عشان ترجع لنفس الإصدار والصفحة. لو المشرف سحب الإصدار، الملاحظة تفضل مقروءة لصاحبها والرابط يظهر كغير متاح. [عقد التأكيد والحفظ](docs/06-API.md#p05-implemented-contracts)

### الاختبارات المحلية

شغّل الأوامر دي من جذر المشروع في طرفية منفصلة. وضع الاختبار بيستخدم `.env.test` وقاعدة `unihub_test` على بورت 55433. Playwright بيشغّل الـAPI على 8001 والويب على 5174 أثناء الاختبار.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/database.ps1 -Mode test
$env:UNIHUB_MODE = 'test'
uv run --locked alembic upgrade head
uv run --locked python -m api.seed
uv run --locked ruff check api
uv run --locked mypy
uv run --locked pytest -q
npm.cmd --prefix web run lint
npm.cmd --prefix web run typecheck
npm.cmd --prefix web run build
Push-Location web
npx.cmd playwright install chromium --only-shell
Pop-Location
npm.cmd --prefix web test
Remove-Item Env:UNIHUB_MODE
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/database.ps1 -Mode test -Stop
```

<a id="git-main"></a>
## شغل الفريق على `main` فقط

قبل ما تبدأوا، اتفقوا مين مسؤول عن كل مرحلة. شغّل `git status -sb` وراجع أي تغييرات محلية قبل تبديل الفرع. لو مجلد المشروع نظيف، حدّث نسختك كده من جذر المشروع.

```powershell
git switch main
git pull --ff-only origin main
```

فعّل فحوصات Git مرة واحدة في كل نسخة محلية بعد مراجعة [ملفات الفحص](scripts/git-hooks). بتمنع تسجيل تغييرات خارج `main` ورفعها لفرع تاني. إعدادات Git المحلية مش بتتنقل مع الرفع.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-main-hooks.ps1
```

1. راجع آخر تحديث في [سجل التقدم](docs/PROGRESS.md) والكود والاختبارات، واختار المرحلة اللي لسه ناقصة من [جدول المراحل](docs/PHASES.md). وجود ملف برومبت لوحده مش معناه إن المرحلة اتنفّذت.
2. افتح محادثة Local واحدة للمرحلة على `main` وانسخ اللي بعد الخط الفاصل من البرومبت. لو الجلسة اتقطعت، استخدم رسالة الاستكمال في جدول المراحل وراجع التغييرات قبل تكرار أي خطوة.
3. راجع الفرق وشغّل الاختبارات وحدّث سجل التقدم في الآخر. بعد نجاح الفحص اعمل commit لملفات المرحلة بس وارفع بـ `git push origin main`.
4. لو حد رفع تغيير قبلك وGit رفض التحديث، راجعوا الفرق ووفّقوا بين التغييرات على `main` وأعيدوا الاختبارات المتأثرة. ما تستخدمش `--force`.

## تقسيم التسليم

| المحطة | البرومبتات | المهام الأصلية | النتيجة |
|---|---|---|---|
| المناقشة الأولى | P00–P07 وتشمل P1.5 | D01–D08 | حساب الدرجة، سؤال بالمصدر، ملاحظة خاصة، وتجربة النموذج الأول |
| الوظائف الأساسية | P08–P17 | C01–C10 | المعدل والتدريب والخطط والمجتمع والإرشاد والنموذج الثاني |
| التسليم النهائي | P18–P19 | C11–C12 | أدوات المذاكرة المتقدمة، الاختبارات والعرض النهائي |

## مراجع التنفيذ

- [النطاق والمتطلبات](docs/01-PRODUCT.md) · [قواعد الدرجات](docs/02-RULES.md) · [تصميم الواجهة](docs/03-UX.md)
- [البنية التقنية](docs/04-ARCHITECTURE.md) · [البيانات](docs/05-DATA.md) · [واجهات البرمجة](docs/06-API.md)
- [المساعد والمصادر](docs/07-AI.md) · [تدريب النموذجين](docs/08-ML.md) · [اختبارات القبول](docs/09-DELIVERY.md)
- [البيانات التجريبية](examples/demo.json) · [تعليمات Codex](AGENTS.md) · [تعليمات Claude](CLAUDE.md)
