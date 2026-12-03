"""Real Chromium, separate browser profiles, a fresh on-disk DB and the packaged launcher."""
import os
import re
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import time
import json
from datetime import date, timedelta
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
PASS = "release-test-strong-password"
PICKUP = (date.today() + timedelta(days=2)).isoformat()
DELIVERY = (date.today() + timedelta(days=3)).isoformat()
def port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]

class Service:
    def __init__(self, folder):
        self.db = Path(folder, "browser.sqlite")
        self.front = port()
        self.url = f"http://127.0.0.1:{self.front}"
        self.env = dict(os.environ, PORT=str(port()), FRONTEND_PORT=str(self.front),
                        TRUCKORA_DB=str(self.db), TRUCKORA_RUNTIME=folder,
                        NODE_ENV="test", COOKIE_SECURE="false",
                        QY_LOCAL_ADMIN_PASSWORD=PASS, QY_LOCAL_ADMIN_EMAIL="admin@browser.invalid")
    def start(self):
        self.child = subprocess.Popen(["node", "scripts/start.mjs"], cwd=ROOT, env=self.env)
        for _ in range(250):
            if self.child.poll() is not None:
                raise RuntimeError("Launcher exited")
            try:
                if Path(self.env["TRUCKORA_RUNTIME"], f"control-{self.front}.json").exists():
                    with urlopen(self.url+"/api/health", timeout=1) as response:
                        if json.load(response)["ok"]: return
            except OSError: pass
            time.sleep(.05)
        raise RuntimeError("Release launcher health timeout")
    def stop(self):
        if self.child.poll() is None:
            try: subprocess.run(["node", "scripts/start.mjs", "--stop"], cwd=ROOT, env=self.env, check=True, timeout=10)
            finally:
                try: self.child.wait(timeout=6)
                except subprocess.TimeoutExpired: self.child.terminate(); self.child.wait(timeout=3)

def button(p, text): return p.get_by_role("button", name=text, exact=True)
def heading(p, text): return p.get_by_role("heading", name=text, exact=True)
def fill(p, name, text): p.locator(f'[name="{name}"]').fill(str(text))
def select(p, name, text): p.locator(f'select[name="{name}"]').select_option(str(text))
def nav(p, name):
    toggle = p.get_by_role("button", name="Menyuni ochish")
    if toggle.is_visible(): toggle.click()
    p.locator(".rail").get_by_role("link", name=name, exact=True).click()
def form(p, name):
    return p.locator("form").filter(has=p.locator(f'[name="{name}"]'))
def register(p, role, name):
    button(p,"Ro‘yxatdan o‘tish").click()
    p.get_by_label("Hisob turi").select_option(role)
    fill(p,"name",name);fill(p,"phone","+998901234567");fill(p,"login",name.lower()+"@browser.invalid")
    fill(p,"password",PASS);fill(p,"confirm",PASS);p.locator('[name="terms"]').check()
    button(p,"Hisob yaratish").click()
    expect(heading(p,"Profilni to‘ldiring")).to_be_visible()
    select(p,"region","Samarqand")
    if role=="business":fill(p,"organization","Atlas Test")
    button(p,"Ish stolini ochish").click()
    expect(heading(p,"Ish stoli")).to_be_visible()
def login(p,email):
    fill(p,"login",email);fill(p,"password",PASS);button(p,"Hisobga kirish").click()
    expect(heading(p,"Ish stoli")).to_be_visible()

def run(browser, service, tmp):
    errors=[];bad=[];failures=[]
    # A small self-generated PNG with valid CRCs; the server decodes and re-encodes it.
    import struct, zlib
    def chunk(kind, data):
        return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data)&0xffffffff)
    fixture=Path(tmp,"proof.png")
    fixture.write_bytes(bytes.fromhex("89504e470d0a1a0a")+chunk(b"IHDR",struct.pack(">IIBBBBB",2,2,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"\0\xe1\x8a\x64\xe1\x8a\x64"*2))+chunk(b"IEND",b""))
    def context(viewport=None):
        ctx=browser.new_context(viewport=viewport or {"width":1440,"height":900},color_scheme="dark",
          geolocation={"latitude":39.6542,"longitude":66.9597},permissions=["geolocation"])
        p=ctx.new_page();p.set_default_timeout(7000)
        p.on("pageerror", lambda err: errors.append(str(err)))
        p.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
        p.on("response",lambda r: bad.append((r.status,r.url)) if r.status>=400 else None)
        p.on("requestfailed",lambda r:failures.append((r.url,r.failure)) if "ERR_ABORTED" not in str(r.failure) else None)
        p.goto(service.url);return ctx,p
    capture=os.environ.get("TRUCKORA_TEST_CAPTURES")
    def photo(p,name):
        if capture:
            Path(capture).mkdir(parents=True,exist_ok=True);p.screenshot(path=str(Path(capture,name+".jpg")),type="jpeg",quality=74)
    def fit(p):
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(p.url,p.evaluate("Array.from(document.querySelectorAll('*')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>[e.tagName,e.className,Math.round(e.getBoundingClientRect().right)])"))
    owner_ctx,o=context()
    expect(heading(o,"Xush kelibsiz.")).to_be_visible()
    expect(o.locator("video")).to_have_js_property("readyState",4)
    assert o.locator(".film button").count()==0
    for w,h in [(1920,1080),(1440,900),(1024,768),(390,844)]:
        o.set_viewport_size({"width":w,"height":h});fit(o)
    o.set_viewport_size({"width":1440,"height":900});photo(o,"login")
    register(o,"owner","Atlas")
    nav(o,"Sozlamalar");expect(heading(o,"Sozlamalar")).to_be_visible()
    fill(form(o,"name"),"name","Atlas Dispatch");button(form(o,"name"),"Saqlash").click()
    expect(o.get_by_text("Profil saqlandi.")).to_be_visible()
    o.locator(".rail-exit").click()
    login(o,"atlas@browser.invalid")
    nav(o,"Yuklar bozori");button(o,"Yuk joylashtirish").click()
    d=o.get_by_role("dialog");fill(d,"cargoType","To‘qimachilik rulonlari");select(d,"origin","Samarqand");select(d,"destination","Toshkent")
    fill(d,"weightKg","4000");fill(d,"volume","10");fill(d,"pickupDate",PICKUP);fill(d,"deliveryDeadline",DELIVERY);fill(d,"offeredPriceUZS","1800000");fill(d,"description","Quruq kuzov")
    button(d,"Saqlash").click();expect(d).to_have_count(0);expect(heading(o,"To‘qimachilik rulonlari")).to_be_visible()
    o.reload();expect(heading(o,"To‘qimachilik rulonlari")).to_be_visible()
    button(o,"Saqlanganlarga qo‘shish yoki olib tashlash").click();button(o,"Saqlangan").click()
    expect(heading(o,"To‘qimachilik rulonlari")).to_be_visible();button(o,"Tafsilotlar").click()
    o.get_by_label("Yuk rasmi").set_input_files(fixture);expect(o.get_by_role("img",name="Yuk rasmi")).to_be_visible()
    button(o,"Tahrirlash").click()
    fill(o.get_by_role("dialog"),"description","Namlikdan himoya qiling");button(o.get_by_role("dialog"),"Saqlash").click()
    expect(o.get_by_role("dialog")).to_have_count(0)
    print("PASS owner registration, onboarding, profile, logout, login, cargo creation/edit/favorite/reload",flush=True)
    driver_ctx,p=context({"width":390,"height":844});register(p,"driver","Karim");nav(p,"Transport va safarlar")
    button(p,"Transport qo‘shish").click();d=p.get_by_role("dialog")
    fill(d,"plate","01TRK700");fill(d,"capacityKg","12000");fill(d,"volume","60");button(d,"Saqlash").click()
    p.get_by_label("Shaxs hujjati").set_input_files(fixture);expect(p.get_by_role("img",name="Shaxs hujjati")).to_be_visible()
    p.get_by_label("Transport hujjati").set_input_files(fixture);expect(p.get_by_role("img",name="Transport hujjati")).to_be_visible()
    button(p,"Tekshiruvga yuborish").click();expect(p.get_by_text("Tekshiruv kutilmoqda",exact=False)).to_be_visible()
    button(p,"Safar yaratish").click();d=p.get_by_role("dialog");select(d,"currentCity","Samarqand");select(d,"returnCity","Toshkent")
    fill(d,"departureDate",PICKUP);fill(d,"availableKg","8000");fill(d,"availableVolume","35");button(d,"Saqlash").click()
    expect(d).to_have_count(0);button(p,"Taklif berish").click()
    d=p.get_by_role("dialog");fill(d,"amount","1620000");button(d,"Taklif yuborish").click()
    expect(d.get_by_text("Taklifingiz",exact=False)).to_be_visible();button(d,"Yopish").click()
    nav(p,"Buyurtmalar");button(p,"Narxni o‘zgartirish").click()
    d=p.get_by_role("dialog");fill(d,"amount","1600000");button(d,"Saqlash").click()
    expect(d).to_have_count(0);nav(o,"Buyurtmalar");expect(o.locator(".load-card strong")).to_have_text(re.compile(r"1[^0-9]?600[^0-9]?000"))
    button(o,"Qabul qilish va bronlash").click();o.get_by_role("link",name="Buyurtmani ochish").click()
    p.get_by_role("link",name="Buyurtmani ochish").click()
    with o.expect_download() as dl: o.get_by_role("link",name="Shartnoma PDF").click()
    pdf=Path(tmp,"contract.pdf");dl.value.save_as(str(pdf));assert pdf.read_bytes().startswith(b"%PDF-")
    if shutil.which("pdftotext"):
        contents=subprocess.check_output(["pdftotext","-layout",str(pdf),"-"]).decode()
        assert "Atlas Dispatch" in contents and "Karim" in contents and "To‘qimachilik" in contents,contents
    fill(p,"body","Ombor yonidaman");button(p,"Yuborish").click()
    expect(o.get_by_text("Ombor yonidaman",exact=True)).to_be_visible()
    fill(o,"body","Qabul qilamiz");button(o,"Yuborish").click()
    expect(p.get_by_text("Qabul qilamiz",exact=True)).to_be_visible()
    print("PASS mobile vehicle, route, SmartMatch, bid/edit, owner acceptance, booking, PDF and two-way chat",flush=True)
    def verify(stage_name):
        button(o,"Tasdiqlash kodi yaratish").click()
        token=o.get_by_test_id("verification-code").inner_text()
        assert len(token)==6
        fill(p,"code",token);button(p,stage_name).click()
    verify("Yukni olishni tasdiqlash")
    button(p,"Safarni boshlash").click()
    button(p,"Joylashuvimni yuborish").click()
    expect(o.get_by_text("39.65420, 66.95970",exact=False)).to_be_visible()
    p.get_by_label("Yetkazish rasmi").set_input_files(fixture)
    expect(o.get_by_role("img",name="Yetkazish rasmi")).to_be_visible()
    verify("Yetkazishni tasdiqlash")
    button(o,"Tashuvni yakunlash").click()
    select(o,"stars","5");fill(form(o,"stars"),"body","Vaqtida yetkazildi");button(o,"Baho berish").click()
    expect(p.get_by_text("Vaqtida yetkazildi",exact=False)).to_be_visible();button(p,"Baho berish").click()
    photo(o,"shipment");fit(o);fit(p)
    nav(p,"Hisob daftari")
    expect(p.locator(".inner h2")).to_have_text(re.compile(r"1[^0-9]?520[^0-9]?000"))
    nav(o,"Ish stoli");photo(o,"dashboard")
    for w,h in [(1920,1080),(1440,900),(1024,768),(390,844)]:
        o.set_viewport_size({"width":w,"height":h});fit(o);expect(heading(o,"Ish stoli")).to_be_visible()
    nav(o,"Ish stoli");button(o,"Mavzuni almashtirish").click();assert o.locator("html").get_attribute("data-theme")=="light";o.reload()
    expect(o.locator("html")).to_have_attribute("data-theme","light");o.set_viewport_size({"width":1440,"height":900})
    nav(o,"Xarita");expect(o.locator(".maplibregl-canvas")).to_be_visible();o.get_by_label("Oraliq shahar").select_option("Jizzax");button(o,"Yo‘nalish tuzish").click()
    expect(o.locator(".map-legend")).to_contain_text(re.compile("Samarqand|marshruti mavjud emas"),timeout=14000);fit(o)
    nav(o,"Hisoblagichlar");o.get_by_label("Masofa (km)",exact=True).fill("450");expect(o.locator(".profit-highlight strong")).not_to_be_empty()
    nav(o,"Yuk rejalash");expect(o.get_by_test_id("packing-result")).to_contain_text("12 / 12")
    fill(o,"count","100");button(o,"Joylashtirish").click();expect(o.get_by_test_id("packing-result")).to_contain_text("50 / 100")
    button(o,"Qutilarni 90° burish").click();button(o,"3D ko‘rinish").click()
    expect(o.locator(".load-view canvas")).to_be_visible();o.locator(".load-view").hover();o.mouse.wheel(0,-75)
    button(o,"2D ko‘rinish").click();button(o,"Radar").click();o.get_by_label("Markaz").select_option("Toshkent")
    button(o,"MultiCargo").click();expect(heading(o,"MultiCargo")).to_be_visible()
    nav(o,"Platforma haqida");expect(heading(o,"Har bir kilometr — yangi daromad.")).to_be_visible()
    o.get_by_label("Masofa (km)").fill("100");expect(o.locator(".calculator output")).to_contain_text("450")
    nav(o,"Sozlamalar");fill(form(o,"body"),"body","Yo‘nalish bo‘yicha yordam");button(o,"Murojaat yuborish").click()
    expect(o.get_by_text("Murojaat yuborildi.")).to_be_visible()
    o.locator(".bell").click();button(o,"O‘qilgan deb belgilash").click();expect(o.locator(".bell i")).to_have_count(0)
    company_ctx,c=context();register(c,"business","AtlasTeam");nav(c,"Buyurtmalar")
    expect(c.get_by_role("link",name="Buyurtmani ochish")).to_have_count(0)
    nav(c,"Kompaniya");button(c,"Kompaniya yaratish").click()
    dialog=c.get_by_role("dialog");fill(dialog,"name","Atlas Logistics");button(dialog,"Saqlash").click()
    expect(c.get_by_label("Faol kompaniya")).to_contain_text("Atlas Logistics")
    button(c,"Bo‘lim ochish").click();dialog=c.get_by_role("dialog");fill(dialog,"name","Dispatch");button(dialog,"Saqlash").click()
    expect(c.get_by_role("cell",name="Dispatch",exact=True)).to_be_visible()
    nav(o,"AI yordamchi");button(o,"Buyurtmalarim holati").click()
    expect(o.locator(".pilot-turn").first).to_contain_text("Buyurtmalarim holati")
    o.reload();expect(o.locator(".pilot-thread").first).to_contain_text("Buyurtmalarim holati")
    o.keyboard.press("Control+k")
    q=o.get_by_role("dialog").get_by_role("combobox",name="Yuk, haydovchi, buyurtma yoki sahifa");q.fill("Qabul qilamiz")
    expect(o.get_by_role("option").first).to_contain_text("Qabul qilamiz");q.press("Enter")
    expect(o.locator(".shipment-summary")).to_be_visible()
    nav(o,"Moliya");expect(heading(o,"Moliya")).to_be_visible()
    for w,h in [(1920,1080),(1440,900),(1024,768),(390,844)]:
        o.set_viewport_size({"width":w,"height":h});fit(o)
        c.set_viewport_size({"width":w,"height":h});fit(c)
    nav(o,"Sozlamalar");o.get_by_label("Til / Язык / Language").select_option("en")
    expect(heading(o,"Settings")).to_be_visible();o.reload();expect(heading(o,"Settings")).to_be_visible()
    o.get_by_label("Til / Язык / Language").select_option("uz")
    publicpage=owner_ctx.new_page()
    for lang,path in [("uz","/public/"),("en","/public/en/"),("ru","/public/ru/")]:
        response=publicpage.goto(service.url+path);assert response.status==200
        expect(publicpage.locator("html")).to_have_attribute("lang",lang)
        expect(publicpage.get_by_role("heading",level=1)).to_be_visible()
        assert publicpage.locator('link[rel="canonical"]').count()==1
    publicpage.close()
    print("PASS V10 company creation and department, Copilot persistence, private command search, finance layouts, language preference and public pages",flush=True)
    admin_ctx,a=context();login(a,"admin");nav(a,"Administrator")
    select(a,"status","approved");button(a,"Qarorni saqlash").click();expect(a.get_by_text("Tasdiqlandi",exact=False)).to_be_visible()
    button(a,"Yopish").click();expect(a.get_by_text("Yopildi",exact=True)).to_be_visible()
    print("PASS pickup, tracking, delivery, completion, both reviews, ledger, settings, maps, calculators, 3D, presentation, company isolation and admin",flush=True)
    # Close application views during the intentional outage while retaining each browser profile.
    # This mirrors closing a local application for restart and avoids racing its real polling timer.
    for page in [o,p,c,a]:page.goto("about:blank",wait_until="load")
    service.stop();service.start()
    for page in [o,p,c]:page.goto(service.url)
    nav(o,"Buyurtmalar");o.get_by_role("link",name="Buyurtmani ochish").click()
    expect(o.get_by_text("Qabul qilamiz",exact=True)).to_be_visible();expect(o.get_by_text("Vaqtida yetkazildi",exact=False)).to_be_visible()
    expect(o.locator(".timeline li")).to_have_count(8);expect(o.locator(".shipment-summary .state")).to_have_text("Yakunlandi")
    nav(p,"Hisob daftari");expect(p.get_by_role("link",name="TR-1",exact=False)).to_be_visible()
    nav(p,"Transport va safarlar");expect(p.get_by_text("Haydovchi tasdiqlandi",exact=False)).to_be_visible()
    expect(o.get_by_role("img",name="Yetkazish rasmi")).to_be_visible()
    with sqlite3.connect(service.db) as db:
        assert db.execute("PRAGMA integrity_check").fetchone()==("ok",)
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        counts={table:db.execute("SELECT count(*) FROM "+table).fetchone()[0] for table in ["users","cargo","vehicles","trips","offers","bookings","events","messages","locations","ledger","reviews"]}
        assert counts==dict(users=4,cargo=1,vehicles=1,trips=1,offers=1,bookings=1,events=8,messages=2,locations=1,ledger=3,reviews=2),counts
        assert db.execute("SELECT sum(amount) FROM ledger").fetchone()==(0,)
    for ctx in [admin_ctx,company_ctx,driver_ctx,owner_ctx]:ctx.close()
    assert not errors,errors
    assert not bad,bad
    assert not failures,failures
    print("PASS backend restart, preserved sessions and records, SQLite integrity, zero browser errors; "+json.dumps(counts),flush=True)

if __name__=="__main__":
    with tempfile.TemporaryDirectory(prefix="truckora-browser-") as tmp, sync_playwright() as pw:
        service=Service(tmp);service.start()
        try:
            exe=os.environ.get("CHROMIUM_PATH") or shutil.which("chromium")
            browser=pw.chromium.launch(executable_path=exe,headless=True,args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
            try:run(browser,service,tmp)
            finally:browser.close()
        finally:service.stop()
