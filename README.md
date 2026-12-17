# دليل ستيب واي — Stepway Guide

تطبيق ويب عربي (RTL) لملاك رينو ستيب واي في مصر: الأعطال، لمبات التابلوه، الصيانة، وقايمة فحص قبل الشراء. يعمل بدون إنترنت بعد أول فتح.

An Arabic (RTL) offline-first web app for Renault Stepway owners in Egypt: faults by symptom, the dashboard-light gallery, maintenance intervals, and an interactive pre-purchase checklist.

![لقطات من التطبيق](screenshot.png)

## المحتوى / What is inside

| | |
|---|---|
| ٢٤ عطل | بالعرض والسبب والتكلفة والتصرف ودرجة التأكد والمصدر |
| ٢٦ لمبة تابلوه | رمز مرسوم + المعنى + التصرف + الاستعجال، مع فلتر |
| ١٢ رسالة كمبيوتر | نص الرسالة بالكلام ومعناها وتعمل إيه |
| ٣ جداول صيانة | ٨ صباب، ١٦ صباب، ومشترك، مع ظروف مصر |
| ٤ مجموعات فحص | قايمة قبل الشراء تفاعلية لكل فئة |
| ٤٠ مصدر | كل رقم مربوط بمصدر مسمّى، وروابطه |

## التشغيل / Run locally

```bash
# أي سيرفر ثابت. خدمة العمل (service worker) تحتاج http، مش file://
python3 -m http.server 8000
# ثم افتح http://localhost:8000/
```

## البنية / Structure

```
index.html            الصفحة الوحيدة (shell)
styles.css            التنسيقات — RTL، موبايل أولًا
app.js                الراوتر والشاشات والتخزين المحلي
search.js             بحث بالعرض مع تطبيع عربي ومرادفات مصرية
data.js               المحتوى المولّد من ملفات البحث (مصادر ومراجع)
sw.js                 service worker — تخزين بإصدار
manifest.webmanifest  بيانات التثبيت على الهاتف
icons/                أيقونات التطبيق
```

`data.js` مولّد آليًا من ملفات المحتوى (الأعطال، الصيانة، اللمبات، المصادر) ولا يُحرَّر يدويًا.

## الخصوصية / Privacy

لا حسابات، لا تحليلات، لا إعلانات، ولا أي طلب شبكة بعد التحميل الأول. اختيار عربيتك وإجابات الفحص تُخزَّن في `localStorage` على الجهاز فقط.

No accounts, no analytics, no ads, no network requests at runtime. Variant choice and checklist answers stay in `localStorage` on the device.

## حدود / Limits

الدليل مش دليل إصلاح: مفيش عزوم ربط ولا خطوات فك وتركيب. الأرقام المرجعية مربوطة بمصادر مسمّاة، والمصنعية في مصر غير منشورة فبتتطلب عرض مكتوب. اللي الأدلة فيه ضعيفة مكتوب عليه «غير مؤكد» بدل ما يتغطى.

The symbols are drawn for this guide on the shape of the well-known cluster symbols, not Renault artwork and not photographs. Not affiliated with Renault or Dacia.
