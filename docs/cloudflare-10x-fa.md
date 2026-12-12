# گذاشتن Mini App پشت CDN (Cloudflare) — MMTrade 10X

## چرا

اندازه‌گیری‌ها نشان داد سرور سریع است: nginx همان فایل را از `127.0.0.1` در ۱۰ تا ۲۰
میلی‌ثانیه و از اینترنت در ۱۶۰ میلی‌ثانیه می‌دهد. کندی فقط وقتی است که مسیر کاربر طولانی
می‌شود (کاربر VPN دارد و ترافیک از کشور دیگری می‌رود و برمی‌گردد). با CDN، کاربر VPN به
نزدیک‌ترین لبه وصل می‌شود، فایل‌های ثابت از همان لبه می‌آیند و لبه با مسیر بهینه به سرور
وصل می‌شود. این تنها کاری است که برای همهٔ کاربران VPN اثر دارد.

## گام ۱ — افزودن دامنه

1. در Cloudflare حساب بسازید و `Add a site` را بزنید: `mmtrade10x.ir`.
2. پلن Free را انتخاب کنید.
3. Cloudflare دو nameserver می‌دهد؛ آن‌ها را در پنل ثبت‌کنندهٔ دامنه (`.ir`) جای
   nameserverهای فعلی بگذارید. تا انتشار DNS، دامنه مثل قبل کار می‌کند.

## گام ۲ — رکوردها

| نام | نوع | مقدار | Proxy |
| --- | --- | --- | --- |
| `@` | A | آی‌پی سرور | Proxied (ابر نارنجی) |
| `www` | CNAME | `mmtrade10x.ir` | Proxied |

اگر رکورد دیگری (زیردامنه) دارید که نباید از CDN بگذرد، آن را DNS only بگذارید.

## گام ۳ — SSL

`SSL/TLS` → `Overview` → حالت **Full (strict)**. سرور گواهی معتبر دارد، پس این حالت امن
است و حلقهٔ ریدایرکت نمی‌سازد.

## گام ۴ — قواعد کش

`Rules` → `Cache Rules`:

1. **کش استاتیک**
   - اگر: `URI Path` starts with `/miniapp/` یا starts with `/uploads/`
   - آنگاه: `Cache eligible`، `Edge TTL` = 1 ماه، `Browser TTL` = respect origin
2. **بدون کش برای مسیرهای پویا**
   - اگر: `URI Path` starts with `/admin` یا `/public` یا `/webhook` یا `/health`
   - آنگاه: `Bypass cache`
3. **درخواست‌های غیر GET**: در `Caching` → `Cache Rules` گزینهٔ
   `Cache POST requests` را روشن نکنید. مسیرهای مینی‌اپ که `POST` هستند (مثل
   `/public/page-lifecycle` و `/content/page`) باید همیشه به سرور برسند.

## گام ۵ — nginx پشت CDN

فایل آمادهٔ `docs/cloudflare-real-ip.conf` در همین مخزن است. آن را نصب و در بلوک `server`
دامنه include کنید تا آی‌پی واقعی کاربر در لاگ و محدودیت نرخ درست بماند:

```bash
sudo mkdir -p /etc/nginx/snippets
sudo cp /srv/projects/mmtrade/docs/cloudflare-real-ip.conf /etc/nginx/snippets/cloudflare-real-ip.conf
sudo sed -i '/# CLOUDFLARE_REAL_IP_R1/d' /etc/nginx/sites-available/mmtrade10x
sudo sed -i '0,/listen \[::\]:443 ssl http2;/s//listen [::]:443 ssl http2;\n    include \/etc\/nginx\/snippets\/cloudflare-real-ip.conf; # CLOUDFLARE_REAL_IP_R1/' /etc/nginx/sites-available/mmtrade10x
sudo nginx -t && sudo systemctl reload nginx
grep -n 'cloudflare-real-ip' /etc/nginx/sites-available/mmtrade10x
```

فهرست رسمی این بازه‌ها در <https://www.cloudflare.com/ips/> است؛ اگر Cloudflare آن را
عوض کرد، همان فایل snippet را به‌روز کنید.

## گام ۶ — بررسی

```bash
curl -sI https://mmtrade10x.ir/miniapp/10x-theme.css | grep -i cf-cache-status
curl -sI https://mmtrade10x.ir/miniapp/ | head -1
```

- در فایل‌های ثابت باید `cf-cache-status: HIT` یا `MISS` ببینید و بار دوم `HIT` شود.
- صفحهٔ HTML باید `cf-cache-status: DYNAMIC` باشد (بدون کش).

## نکته‌ها

- بعد از فعال شدن CDN، در Cloudflare → `Speed` → `Brotli` را روشن کنید؛ حجم CSS و JS
  حدود ۲۰ درصد دیگر کم می‌شود.
- اگر روزی رکوردها را Proxied کردید و دامنه از کار افتاد، اولین جای بررسی
  `SSL/TLS` است: Full (strict) با گواهی معتبر سرور کار می‌کند.
- پنل مدیریت (`/admin`)، مسیرهای `/public/*` و درخواست‌های `POST` را bypass نگه دارید.
