-- Add the 5 Product carousel card images under Home section 6.
INSERT INTO "WebsiteMedia" (id, "tenantId", page, language, section, kind, label, url, version)
SELECT md5(t.id || '/' || v.page || '/' || v.language || '/' || v.section || '/' || v.url), t.id, v.page, v.language, v.section, v.kind, v.label, v.url, 0 FROM "Tenant" t, (VALUES
('home', 'en', 6, 'image', 'Carousel · Pantyliners', 'https://kawada.steez.digital/images/home/lines/pantyliners-clean.webp'),
('home', 'en', 6, 'image', 'Carousel · Period Pants', 'https://kawada.steez.digital/images/home/lines/period-pants-plinth-clean.webp'),
('home', 'en', 6, 'image', 'Carousel · Sanitary Pads', 'https://kawada.steez.digital/images/home/lines/sanitary-pads-clean.webp'),
('home', 'en', 6, 'image', 'Carousel · Incontinence Care', 'https://kawada.steez.digital/images/home/lines/incontinence-pads-clean.webp'),
('home', 'en', 6, 'image', 'Carousel · Period Pants Softness', 'https://kawada.steez.digital/images/home/lines/period-pants-linen-clean.webp'),
('home', 'zh', 6, 'image', '轮播卡片 · 护垫', 'https://kawada.steez.digital/images/home/lines/pantyliners-clean.webp'),
('home', 'zh', 6, 'image', '轮播卡片 · 经期裤', 'https://kawada.steez.digital/images/home/lines/period-pants-plinth-clean.webp'),
('home', 'zh', 6, 'image', '轮播卡片 · 卫生巾', 'https://kawada.steez.digital/images/home/lines/sanitary-pads-clean.webp'),
('home', 'zh', 6, 'image', '轮播卡片 · 失禁护理', 'https://kawada.steez.digital/images/home/lines/incontinence-pads-clean.webp'),
('home', 'zh', 6, 'image', '轮播卡片 · 经期裤细节', 'https://kawada.steez.digital/images/home/lines/period-pants-linen-clean.webp'),
('home', 'es', 6, 'image', 'Carrusel · Protectores diarios', 'https://kawada.steez.digital/images/home/lines/pantyliners-clean.webp'),
('home', 'es', 6, 'image', 'Carrusel · Bragas menstruales', 'https://kawada.steez.digital/images/home/lines/period-pants-plinth-clean.webp'),
('home', 'es', 6, 'image', 'Carrusel · Compresas', 'https://kawada.steez.digital/images/home/lines/sanitary-pads-clean.webp'),
('home', 'es', 6, 'image', 'Carrusel · Incontinencia', 'https://kawada.steez.digital/images/home/lines/incontinence-pads-clean.webp'),
('home', 'es', 6, 'image', 'Carrusel · Bragas menstruales detalle', 'https://kawada.steez.digital/images/home/lines/period-pants-linen-clean.webp')
) AS v(page, language, section, kind, label, url) WHERE t.slug = 'kawada' ON CONFLICT (id) DO NOTHING;
