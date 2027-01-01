# UniHub | دليل البرومبتات

## تشغيل ديمو P00 محليًا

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

الحزمة دي فيها 21 برومبت للتنفيذ، موزعين على 3 مراحل تسليم. كل برومبت لمحادثة واحدة في Codex. الحزمة فيها المواصفات وبيانات تجريبية. كود التطبيق ونتائج التدريب بييجوا مع التنفيذ.

بعد ما تراجع تنفيذ P01، شغّل [مرحلة التصميم P1.5](prompts/P01.5-design-system.md) قبل P02. المرحلة دي بتطبّق [نظام التصميم](docs/10-DESIGN-SYSTEM.md) على الشاشات الموجودة. باقي المراحل بتستخدم نفس المكونات وبتقارن شاشاتها مع [الصور الـ12 وملفات التصميم](docs/design-references/README.md). الصور فيها بيانات تجريبية.

```text
Read AGENTS.md, docs/PROGRESS.md and prompts/P01.5-design-system.md. Implement P1.5 only, verify the existing features and visual checks, record the results, then stop before P02.
```

## ابدأ من هنا

1. افتح مجلد UniHub الحالي. ضيف محتويات الحزمة مع دمج أي ملفات تعليمات موجودة عندك من غير استبدالها. لو الكود متوزع على أكتر من ريبو، احتفظ بمكان موحّد للمواصفات وخلّي المسارات واضحة للأداة.
2. افتح [جدول المراحل والموديلات](docs/PHASES.md). ابدأ من [P00](prompts/P00-foundation.md) لو المشروع لسه في بدايته. لو فيه شغل سابق راجعه مقابل شروط القبول وسجّل الدليل في [سجل التقدم](docs/PROGRESS.md).
3. افتح محادثة Local جديدة على الفرع المقترح أو الفرع المتفق عليه عندكم. انسخ اللي بعد الخط الفاصل فقط أو استخدم الرسالة دي لو الملفات موجودة في مجلد المشروع.

```text
Read AGENTS.md, docs/PROGRESS.md and prompts/P00-foundation.md. Implement P00 only. Follow its tests and completion checklist, record the verified results, then stop.
```

4. راجع التغييرات ونتائج الاختبارات قبل الانتقال للمرحلة اللي بعدها. كل فرع لازم يكون شايف شغل المراحل السابقة وسجلّها. البرومبتات بتقترح commit محلي بعد نجاح الاختبارات إذا كان مسموح، والرفع والدمج بقرار الفريق.
5. لو الجلسة اتقطعت، ارجع لنفس الفرع واستخدم رسالة الاستكمال في ملف المراحل. لما تستخدم المسار ده، ما تشغّلش البرومبتات الثلاثة القديمة معاه عشان ما يتكررش الشغل.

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
