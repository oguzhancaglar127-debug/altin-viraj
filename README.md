# Altın Viraj

Tarayıcıda çalışan, tek HTML dosyalık 3D yarış oyunu. Kodu Claude Opus 5.6 yazdı, [Pixagor AI](https://www.youtube.com/@pixagorai) kanalında denendi.

3 tur, 5 rakip. Oyun motoru, hazır 3D model, doku ya da ses dosyası yok: çizim için Three.js kullanılıyor, kalanı koddan çıkıyor. Takım, pilot ve sponsor adları uydurmadır.

## Oyna

**[oguzhancaglar.io/altin-viraj](https://oguzhancaglar.io/altin-viraj/)** (bilgisayardan)

İstersen `index.html` dosyasını indirip tarayıcıda aç. Kurulum gerekmez.

| Tuş | İş |
|---|---|
| Ok tuşları / WASD | Sür |
| Boşluk | El freni, drift |
| Shift | Batarya |
| C | Kamera |
| R | Piste dön |
| P | Duraklat |
| M | Ses |

Bilgisayar oyunudur, oyun koluyla da oynanır. Telefondan açanı `mobil.html` karşılar.

## Nasıl yapıldı?

İlk prompt:

> Tarayıcıda çalışan, tek HTML dosyalık 3D bir formula yarış oyunu yap. Gerçek takım, pilot ve marka adı kullanma, hepsini kendin uydur. Sürüş hissi iyi olsun: hız, fren, drift, viraj kenarları. 3 tur, 5 rakip, tur süresi, mini harita, motor sesi. Grafikler gözüme oyun gibi görünsün, prototip gibi değil.

İkinci prompt: "oyunun grafiklerini geliştir".

## Kaynak kod

| Dosya | İçerik |
|---|---|
| `kaynak/main.js` | Oyun döngüsü, sürüş, rakipler, arayüz |
| `kaynak/track.js` | Pist |
| `kaynak/world.js` | Çevre, ışık, tribünler |
| `kaynak/car.js` | Araçlar ve takımlar |
| `kaynak/boru.js` | Görüntü efektleri |
| `kaynak/fx.js` | Kıvılcım, duman, lastik izi |
| `kaynak/audio.js` | Motor ve ortam sesi |
| `mobil.html` | Telefondan girenlere gösterilen sayfa |

Derlemek için: `npm install && npm run derle`

## Lisans

MIT. [Three.js](https://threejs.org) de MIT lisanslıdır.
