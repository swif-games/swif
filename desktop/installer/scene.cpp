// The window people see when they install or uninstall swif: one night scene, drawn over NSIS's own window.
// NSIS still does all the work underneath. This only covers its pages, so the buttons, the text and the
// progress bar here are ordinary Windows controls (keyboards and screen readers get them for free),
// painted from one picture of the whole window. Built by build.mjs, used by hooks.nsh.
#define UNICODE
#define NOMINMAX
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <commctrl.h>
#include <d2d1_3.h>
#include <d2d1svg.h>
#include <dwmapi.h>
#include <dwrite_3.h>
#include <initializer_list>
#include <math.h>
#include <restartmanager.h>
#include <shlwapi.h>
#include <windowsx.h>
#include <wrl/client.h>
#include "scene.h"

using Microsoft::WRL::ComPtr;
using D2D1::ColorF; using D2D1::Point2F; using D2D1::RectF; using D2D1::RoundedRect;

// ---- NSIS ----

struct Item { Item* next; wchar_t text[1]; };
struct Extra { void* flags; void* run; void* clean; int(__stdcall* keep)(HMODULE, UINT_PTR(__cdecl*)(int)); };
#define PLUGIN(name) extern "C" __declspec(dllexport) void __cdecl name(HWND parent, int size, wchar_t*, Item** stack, Extra* extra)

static void pop(Item** stack, wchar_t* to, int room) {
  *to = 0;
  if (Item* item = *stack) { lstrcpynW(to, item->text, room); *stack = item->next; GlobalFree(item); }
}
static void push(Item** stack, int size, const wchar_t* text) {
  Item* item = (Item*)GlobalAlloc(GPTR, sizeof(Item) + size * sizeof(wchar_t));
  lstrcpynW(item->text, text, size); item->next = *stack; *stack = item;
}
const UINT NEXT_PAGE = WM_USER + 8, PAGE_READY = WM_USER + 0xd; // WM_NOTIFY_OUTER_NEXT and WM_NOTIFY_CUSTOM_READY
const int NSIS_PROGRESS = 1004, NSIS_BACK = 3;

// ---- What's on screen ----

enum Mode { ASK, WORK, SAY };
static HMODULE self;
static HWND frame, scene, mark, head, go, no, tick, note, bar, shut, page;
static HWND over; // the button under the mouse
static Mode mode;
static int left_by;               // how the person left the page: 1 is the main button
static bool left_page, given_up, moving, still, keep_hut = true;
static float scale = 1, at, morph = 1, gone;
static ULONGLONG since, last, moved, begun;
static RECT go_box;
static wchar_t slow[200];

const int W = 780, H = 480, LEFT = 56;
static int px(float v) { return (int)lroundf(v * scale); }

// ---- Drawing ----

// Windows crashes a program that's still letting go of these while it unloads, so they go in stop_drawing, before that.
// Nothing here tidies up by itself (hence the new): if stop_drawing never gets called, ending the program is enough.
template <class T> using Kept = ComPtr<T>&;
static Kept<ID2D1Factory> d2d = *new ComPtr<ID2D1Factory>;
static Kept<IDWriteFactory> dwrite = *new ComPtr<IDWriteFactory>;
static Kept<ID2D1DCRenderTarget> paper = *new ComPtr<ID2D1DCRenderTarget>;
static Kept<ID2D1SolidColorBrush> ink = *new ComPtr<ID2D1SolidColorBrush>;
static Kept<IDWriteFontCollection> fonts = *new ComPtr<IDWriteFontCollection>;
static Kept<IDWriteFontFileLoader> font_loader = *new ComPtr<IDWriteFontFileLoader>;
static Kept<IDWriteTextFormat> serif = *new ComPtr<IDWriteTextFormat>, sans = *new ComPtr<IDWriteTextFormat>, strong = *new ComPtr<IDWriteTextFormat>;

struct Sheet {
  HDC dc = nullptr; HBITMAP bits = nullptr;
  void size(int w, int h) {
    drop();
    BITMAPINFO info = { { sizeof(BITMAPINFOHEADER), w, -h, 1, 32, BI_RGB } }; void* data;
    dc = CreateCompatibleDC(nullptr); bits = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &data, nullptr, 0);
    SelectObject(dc, bits);
  }
  void drop() { if (dc) DeleteDC(dc); if (bits) DeleteObject(bits); dc = nullptr; bits = nullptr; }
};
static Sheet lit, empty, shown; // the scene, the scene without the hut, and what's in the window

static const void* resource(int id, UINT& size) {
  HRSRC found = FindResourceW(self, MAKEINTRESOURCEW(id), RT_RCDATA);
  size = SizeofResource(self, found);
  return LockResource(LoadResource(self, found));
}

/** The app's own two fonts, for this process only. Without them (an old Windows 10) it's Georgia and Segoe UI. */
static void load_fonts() {
  ComPtr<IDWriteFactory5> factory; ComPtr<IDWriteInMemoryFontFileLoader> memory; ComPtr<IDWriteFontSetBuilder1> builder;
  if (FAILED(dwrite.As(&factory)) || FAILED(factory->CreateInMemoryFontFileLoader(&memory)) || FAILED(factory->RegisterFontFileLoader(memory.Get()))) return;
  font_loader = memory;
  if (FAILED(factory->CreateFontSetBuilder(&builder))) return;
  for (int id : { SERIF, SANS }) {
    UINT size; const void* data = resource(id, size); ComPtr<IDWriteFontFileStream> plain; ComPtr<IDWriteFontFile> file; UINT64 length; const void* whole; void* ctx;
    if (FAILED(factory->UnpackFontFile(DWRITE_CONTAINER_TYPE_WOFF2, data, size, &plain)) || FAILED(plain->GetFileSize(&length)) || FAILED(plain->ReadFileFragment(&whole, 0, length, &ctx))) return;
    HRESULT made = memory->CreateInMemoryFontFileReference(factory.Get(), whole, (UINT32)length, nullptr, &file);
    plain->ReleaseFileFragment(ctx);
    if (FAILED(made) || FAILED(builder->AddFontFile(file.Get()))) return;
  }
  ComPtr<IDWriteFontSet> set; ComPtr<IDWriteFontCollection1> made;
  if (SUCCEEDED(builder->CreateFontSet(&set)) && SUCCEEDED(factory->CreateFontCollectionFromFontSet(set.Get(), &made))) fonts = made;
}

static ComPtr<IDWriteTextFormat> format(const wchar_t* name, const wchar_t* spare, float size, float line, DWRITE_FONT_WEIGHT weight) {
  ComPtr<IDWriteTextFormat> f; UINT32 i; BOOL has = FALSE;
  if (fonts) fonts->FindFamilyName(name, &i, &has);
  dwrite->CreateTextFormat(has ? name : spare, has ? fonts.Get() : nullptr, weight, DWRITE_FONT_STYLE_NORMAL, DWRITE_FONT_STRETCH_NORMAL, size, L"en-us", &f);
  if (f) f->SetLineSpacing(DWRITE_LINE_SPACING_METHOD_UNIFORM, line, line * 0.76f);
  return f;
}

static bool start_drawing() {
  if (paper) return true;
  if (FAILED(D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED, d2d.GetAddressOf()))) return false;
  if (FAILED(DWriteCreateFactory(DWRITE_FACTORY_TYPE_ISOLATED, __uuidof(IDWriteFactory), (IUnknown**)dwrite.GetAddressOf()))) return false;
  load_fonts();
  serif = format(L"Instrument Serif", L"Georgia", 46, 50, DWRITE_FONT_WEIGHT_NORMAL);
  sans = format(L"Geist", L"Segoe UI", 15, 22, DWRITE_FONT_WEIGHT_NORMAL);
  strong = format(L"Geist", L"Segoe UI", 15, 22, DWRITE_FONT_WEIGHT_MEDIUM);
  auto how = D2D1::RenderTargetProperties(D2D1_RENDER_TARGET_TYPE_SOFTWARE, D2D1::PixelFormat(DXGI_FORMAT_B8G8R8A8_UNORM, D2D1_ALPHA_MODE_IGNORE));
  if (FAILED(d2d->CreateDCRenderTarget(&how, &paper))) return false;
  paper->SetTextAntialiasMode(D2D1_TEXT_ANTIALIAS_MODE_GRAYSCALE);
  return SUCCEEDED(paper->CreateSolidColorBrush(ColorF(0), &ink));
}

static void stop_drawing() {
  for (Sheet* s : { &lit, &empty, &shown }) s->drop();
  ink.Reset(); paper.Reset(); serif.Reset(); sans.Reset(); strong.Reset(); fonts.Reset();
  if (font_loader) dwrite->UnregisterFontFileLoader(font_loader.Get());
  font_loader.Reset(); dwrite.Reset(); d2d.Reset();
}

static void draw_on(Sheet& sheet) {
  RECT all = { 0, 0, px(W), px(H) };
  paper->BindDC(sheet.dc, &all); paper->SetDpi(96 * scale, 96 * scale); paper->BeginDraw();
}
static ID2D1SolidColorBrush* with(UINT32 rgb, float alpha = 1) { ink->SetColor(ColorF(rgb, alpha)); return ink.Get(); }
const UINT32 CREAM = 0xf6f1d9, INK = 0x06223f, NIGHT = 0x081329, BLUE = 0x8fdcf0, WARM = 0xffdf9c;

/** Draws the scene at exactly this size, so it's sharp on any screen. Windows from before 2017 get a plain night sky. */
static void draw_scene(Sheet& sheet, bool hut) {
  sheet.size(px(W), px(H)); if (!paper) return;
  draw_on(sheet); paper->Clear(ColorF(0x0d2747));
  ComPtr<ID2D1DeviceContext5> svg;
  if (SUCCEEDED(paper.As(&svg))) for (int id : { SCENE, MARK }) {
    UINT size; const void* data = resource(id, size); ComPtr<IStream> stream; stream.Attach(SHCreateMemStream((const BYTE*)data, size));
    ComPtr<ID2D1SvgDocument> drawing; ComPtr<ID2D1SvgElement> house, root;
    if (FAILED(svg->CreateSvgDocument(stream.Get(), D2D1::SizeF((float)W, (float)H), &drawing))) continue;
    if (!hut && SUCCEEDED(drawing->FindElementById(L"hut", &house)) && house) { drawing->GetRoot(&root); root->RemoveChild(house.Get()); }
    svg->DrawSvgDocument(drawing.Get());
  }
  paper->EndDraw();
}

static D2D1_RECT_F box(HWND control) {
  RECT r; GetWindowRect(control, &r); MapWindowPoints(nullptr, scene, (POINT*)&r, 2);
  return RectF(r.left / scale, r.top / scale, r.right / scale, r.bottom / scale);
}
static bool on(HWND control) { return control && (GetWindowLongW(control, GWL_STYLE) & WS_VISIBLE); }
static ComPtr<IDWriteTextLayout> layout(HWND control, IDWriteTextFormat* f, float width) {
  wchar_t text[600]; int n = GetWindowTextW(control, text, 600); ComPtr<IDWriteTextLayout> l; if (!paper) return l;
  dwrite->CreateTextLayout(text, n, f, width, 400, &l);
  ComPtr<IDWriteTextLayout1> spaced;
  if (l && f == serif.Get() && SUCCEEDED(l.As(&spaced))) spaced->SetCharacterSpacing(0, -0.69f, 0, { 0, (UINT32)n });
  return l;
}
static void write(HWND control, IDWriteTextFormat* f, ID2D1Brush* brush, float dx = 0, float dy = 0, bool middle = false) {
  if (!on(control)) return;
  auto r = box(control); auto l = layout(control, f, r.right - r.left - dx); if (!l) return;
  if (middle) l->SetTextAlignment(DWRITE_TEXT_ALIGNMENT_CENTER);
  paper->DrawTextLayout(Point2F(r.left + dx, r.top + dy), l.Get(), brush, D2D1_DRAW_TEXT_OPTIONS_CLIP);
}
static bool ringed(HWND control) { return GetFocus() == control && !(SendMessageW(control, WM_QUERYUISTATE, 0, 0) & UISF_HIDEFOCUS); }
static void ring(D2D1_RECT_F r, float round, float out) {
  paper->DrawRoundedRectangle(RoundedRect(RectF(r.left - out, r.top - out, r.right + out, r.bottom + out), round + out, round + out), with(BLUE), 2);
}
static void glow(float x, float y, float r, float alpha) {
  for (int i = 5; i; i--) paper->FillEllipse(D2D1::Ellipse(Point2F(x, y), r * i, r * i), with(WARM, alpha * 0.09f));
  paper->FillEllipse(D2D1::Ellipse(Point2F(x, y), r, r), with(0xfff3cf, alpha));
}

static void pill(HWND control, bool main) {
  if (!on(control)) return;
  auto r = box(control); float round = (r.bottom - r.top) / 2; bool down = Button_GetState(control) & BST_PUSHED, hot = over == control;
  auto shape = RoundedRect(r, round, round);
  if (main) {
    for (int i = 1; i <= 4; i++) paper->FillRoundedRectangle(RoundedRect(RectF(r.left - i, r.top - i + 4, r.right + i, r.bottom + i + 4), round + i, round + i), with(0x040b18, 0.07f));
    paper->FillRoundedRectangle(shape, with(down ? 0xe6dfc1 : hot ? 0xfffbe6 : CREAM));
  } else {
    paper->FillRoundedRectangle(shape, with(NIGHT, down ? 0.6f : hot ? 0.5f : 0.34f));
    paper->DrawRoundedRectangle(RoundedRect(RectF(r.left + 0.5f, r.top + 0.5f, r.right - 0.5f, r.bottom - 0.5f), round, round), with(CREAM, hot ? 0.55f : 0.32f), 1);
  }
  write(control, strong.Get(), with(main ? INK : CREAM), 0, (r.bottom - r.top - 22) / 2, true);
  if (ringed(control)) ring(r, round, 4);
}

static void checkbox() {
  if (!on(tick)) return;
  auto r = box(tick); float y = r.top + (r.bottom - r.top) / 2 - 9; auto square = RoundedRect(RectF(r.left, y, r.left + 18, y + 18), 5, 5);
  bool yes = Button_GetCheck(tick) == BST_CHECKED, hot = over == tick;
  if (yes) {
    paper->FillRoundedRectangle(square, with(CREAM, hot ? 1 : 0.92f));
    ComPtr<ID2D1PathGeometry> path; ComPtr<ID2D1GeometrySink> pen; ComPtr<ID2D1StrokeStyle> round;
    d2d->CreatePathGeometry(&path); path->Open(&pen); pen->BeginFigure(Point2F(r.left + 4.6f, y + 9.4f), D2D1_FIGURE_BEGIN_HOLLOW);
    pen->AddLine(Point2F(r.left + 7.8f, y + 12.6f)); pen->AddLine(Point2F(r.left + 13.4f, y + 5.8f)); pen->EndFigure(D2D1_FIGURE_END_OPEN); pen->Close();
    d2d->CreateStrokeStyle(D2D1::StrokeStyleProperties(D2D1_CAP_STYLE_ROUND, D2D1_CAP_STYLE_ROUND, D2D1_CAP_STYLE_ROUND, D2D1_LINE_JOIN_ROUND), nullptr, 0, &round);
    paper->DrawGeometry(path.Get(), with(INK), 2, round.Get());
  } else {
    paper->FillRoundedRectangle(square, with(NIGHT, 0.3f));
    paper->DrawRoundedRectangle(RoundedRect(RectF(r.left + 0.75f, y + 0.75f, r.left + 17.25f, y + 17.25f), 4.5f, 4.5f), with(CREAM, hot ? 0.9f : 0.65f), 1.5f);
  }
  write(tick, sans.Get(), with(CREAM, hot ? 1 : 0.86f), 28, (r.bottom - r.top - 22) / 2);
  if (ringed(tick)) ring(r, 6, 4);
}

/** The button turns into the bar, and a firefly leads the way along it. */
static void progress() {
  if (!on(bar)) return;
  auto r = box(bar); float mid = (r.top + r.bottom) / 2; auto track = RectF(r.left, mid - 3, r.right, mid + 3);
  float t = 1 - powf(1 - morph, 3);
  if (t < 1 && go_box.right) {
    auto from = RectF(go_box.left / scale, go_box.top / scale, go_box.right / scale, go_box.bottom / scale);
    auto mix = [t](float a, float b) { return a + (b - a) * t; };
    auto now = RectF(mix(from.left, track.left), mix(from.top, track.top), mix(from.right, track.right), mix(from.bottom, track.bottom)); float round = (now.bottom - now.top) / 2;
    paper->FillRoundedRectangle(RoundedRect(now, round, round), with(CREAM, mix(1, 0.2f)));
    return;
  }
  paper->FillRoundedRectangle(RoundedRect(track, 3, 3), with(CREAM, 0.2f));
  float wide = track.right - track.left, x = track.left + fmaxf(6, wide * at), y = mid;
  if (at > 0.004f) paper->FillRoundedRectangle(RoundedRect(RectF(track.left, track.top, x, track.bottom), 3, 3), with(CREAM));
  ULONGLONG now = GetTickCount64();
  if (now - moved > 900 && at < 0.995f && !still) { // nothing to count for now, so it wanders over what's left
    float phase = (float)((now - moved - 900) % 2400) / 2400, far_ = 0.5f - 0.5f * cosf(phase * 6.2832f);
    x += (track.right - x) * far_; y -= 5 * sinf(phase * 25);
  }
  glow(x, y, 3.2f, at >= 0.995f ? 0.6f : 1);
}

/** Stars that come and go, and fireflies over the grass, as in src/parts/Night.svelte. */
static void life() {
  if (still) return;
  static const float stars[][3] = { { 300, 150, 2 }, { 610, 96, 1.6f }, { 820, 210, 2.2f }, { 1010, 60, 1.8f }, { 1180, 236, 1.8f }, { 480, 330, 1.5f } };
  static const float flies[][2] = { { 690, 800 }, { 930, 798 }, { 1010, 776 }, { 1420, 792 }, { 1090, 806 }, { 1370, 742 } };
  float s = (GetTickCount64() - since) / 1000.0f; int i = 0;
  auto x = [](float v) { return (v - VIEW_X) * W / VIEW_W; }; auto y = [](float v) { return (v - VIEW_Y) * W / VIEW_W; };
  for (auto& star : stars) paper->FillEllipse(D2D1::Ellipse(Point2F(x(star[0]), y(star[1])), star[2] * 0.62f, star[2] * 0.62f), with(CREAM, 0.45f + 0.3f * cosf((s + i++ * 1.7f) * 1.047f)));
  for (auto& fly : flies) { float a = (s + i++ * 2.3f) * 0.571f; glow(x(fly[0] + 14 * sinf(a)), y(fly[1] + 9 * sinf(a * 2)), 1.5f, 0.4f + 0.4f * sinf(a * 3)); }
}

static void draw() {
  if (!paper || !lit.dc) return;
  BitBlt(shown.dc, 0, 0, px(W), px(H), lit.dc, 0, 0, SRCCOPY);
  if (gone > 0 && empty.dc) AlphaBlend(shown.dc, 0, 0, px(W), px(H), empty.dc, 0, 0, px(W), px(H), { AC_SRC_OVER, 0, (BYTE)(255 * gone), 0 });
  draw_on(shown);
  life();
  write(head, serif.Get(), with(CREAM));
  write(note, sans.Get(), with(CREAM, 0.86f));
  pill(go, true); pill(no, false); checkbox(); progress();
  auto r = box(shut); float x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; bool can = IsWindowEnabled(shut), hot = over == shut;
  if (can && hot) paper->FillRoundedRectangle(RoundedRect(r, 8, 8), with(CREAM, Button_GetState(shut) & BST_PUSHED ? 0.26f : 0.16f));
  for (float d : { -1.0f, 1.0f }) paper->DrawLine(Point2F(x - 5, y - 5 * d), Point2F(x + 5, y + 5 * d), with(CREAM, can ? (hot ? 1 : 0.75f) : 0.22f), 1.4f);
  if (ringed(shut)) ring(r, 8, 1);
  paper->EndDraw(); GdiFlush();
}
static void redraw() { if (scene) { draw(); RedrawWindow(scene, nullptr, nullptr, RDW_INVALIDATE | RDW_ALLCHILDREN | RDW_NOERASE); } }
static void show_picture(HWND window) {
  PAINTSTRUCT ps; HDC dc = BeginPaint(window, &ps); POINT p = { 0, 0 }; MapWindowPoints(window, scene, &p, 1);
  RECT r; GetClientRect(window, &r); BitBlt(dc, 0, 0, r.right, r.bottom, shown.dc, p.x, p.y, SRCCOPY); EndPaint(window, &ps);
}

// ---- The windows ----

static float text_height(HWND control, IDWriteTextFormat* f, float width) {
  auto l = layout(control, f, width); DWRITE_TEXT_METRICS m = {}; if (l) l->GetMetrics(&m); return m.height;
}
static float text_width(HWND control, IDWriteTextFormat* f) {
  auto l = layout(control, f, 1000); DWRITE_TEXT_METRICS m = {}; if (l) l->GetMetrics(&m); return ceilf(m.width);
}
static void place(HWND control, float x, float y, float w, float h, bool visible) {
  SetWindowPos(control, nullptr, px(x), px(y), px(x + w) - px(x), px(y + h) - px(y), SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOREDRAW | (visible ? SWP_SHOWWINDOW : SWP_HIDEWINDOW));
}
/** The wordmark and the headline never move. What's under them depends on the page. */
static void arrange() {
  auto has = [](HWND control) { return GetWindowTextLengthW(control) > 0; };
  place(mark, LEFT, 96, 92, 44, true); place(head, LEFT - 1, 164, 440, 56, true); place(shut, W - 44, 12, 32, 32, true);
  float y = 246;
  if (mode != WORK && has(note)) { float h = text_height(note, sans.Get(), 372); place(note, LEFT, 226, 372, h, true); y = 226 + h + 22; }
  float wide = fmaxf(184, text_width(go, strong.Get()) + 64);
  place(go, LEFT, y, wide, 48, mode != WORK); place(no, LEFT + wide + 12, y, 120, 48, mode == ASK && has(no));
  place(tick, LEFT, y + 62, text_width(tick, sans.Get()) + 32, 26, mode == ASK && has(tick));
  place(bar, LEFT, y + 14, 300, 20, mode == WORK);
  if (mode == WORK) place(note, LEFT, y + 46, 372, 24, has(note));
  else if (!has(note)) ShowWindow(note, SW_HIDE);
}
static void fit(bool centre, const RECT* near_) {
  MONITORINFO m = { sizeof m }; GetMonitorInfoW(MonitorFromWindow(frame, MONITOR_DEFAULTTONEAREST), &m); auto& work = m.rcWork;
  scale = fminf(scale, fminf((work.right - work.left) / (float)W, (work.bottom - work.top) / (float)H));
  int w = px(W), h = px(H); UINT keep = SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED; int x = 0, y = 0;
  if (centre) { x = (work.left + work.right - w) / 2; y = (work.top + work.bottom - h) / 2; }
  else if (near_) { x = near_->left; y = near_->top; } else keep |= SWP_NOMOVE;
  SetWindowPos(frame, nullptr, x, y, w, h, keep); SetWindowPos(scene, HWND_TOP, 0, 0, w, h, SWP_NOACTIVATE);
  shown.size(w, h); draw_scene(lit, true); if (!keep_hut) draw_scene(empty, false);
  arrange(); redraw();
}

static LRESULT CALLBACK control_proc(HWND window, UINT m, WPARAM w, LPARAM l, UINT_PTR, DWORD_PTR) {
  switch (m) {
    case WM_ERASEBKGND: return 1;
    case WM_PAINT: show_picture(window); return 0;
    case WM_MOUSEMOVE: if (over != window) { over = window; TRACKMOUSEEVENT t = { sizeof t, TME_LEAVE, window }; TrackMouseEvent(&t); redraw(); } break;
    case WM_MOUSELEAVE: if (over == window) over = nullptr; break;
    case WM_NCDESTROY: RemoveWindowSubclass(window, control_proc, 0); break;
  }
  LRESULT result = DefSubclassProc(window, m, w, l);
  switch (m) { case WM_MOUSELEAVE: case WM_SETFOCUS: case WM_KILLFOCUS: case WM_ENABLE: case WM_UPDATEUISTATE: case BM_SETSTATE: case BM_SETCHECK: case WM_CAPTURECHANGED: redraw(); }
  return result;
}

static HWND main_control() { return mode == WORK ? bar : go; }

static void step() {
  ULONGLONG now = GetTickCount64(); float passed = fminf((now - last) / 1000.0f, 0.1f); last = now;
  if (mode == WORK) {
    if (page && IsWindowVisible(page)) ShowWindow(page, SW_HIDE);
    HWND real = page ? GetDlgItem(page, NSIS_PROGRESS) : nullptr;
    float target = !moving ? 1 : real ? SendMessageW(real, PBM_GETPOS, 0, 0) / 30000.0f : at;
    morph = fminf(1, morph + passed / 0.28f);
    if (morph >= 1) {
      if (target > at + 0.002f) { at += fminf(target - at, passed * fmaxf(0.9f, (target - at) * 5)); moved = now; }
      if (!moving && at > 0.998f) at = 1;
    }
    if ((int)SendMessageW(bar, PBM_GETPOS, 0, 0) != (int)(at * 100)) SendMessageW(bar, PBM_SETPOS, (int)(at * 100), 0);
    if (slow[0] && moving && now - begun > 6000) { SetWindowTextW(note, slow); slow[0] = 0; }
    if (!keep_hut) gone = at * at * (3 - 2 * at);
    BOOL can = moving && IsWindowEnabled(GetDlgItem(frame, IDCANCEL)); // only while it's downloading something
    if (IsWindowEnabled(shut) != can) EnableWindow(shut, can);
  }
  if (mode == SAY && GetMenuState(GetSystemMenu(frame, FALSE), SC_CLOSE, MF_BYCOMMAND) & MF_GRAYED) { // Esc and Alt+F4 close it as well
    EnableWindow(GetDlgItem(frame, IDCANCEL), TRUE); EnableMenuItem(GetSystemMenu(frame, FALSE), SC_CLOSE, MF_BYCOMMAND | MF_ENABLED);
  }
  redraw();
}

static LRESULT CALLBACK scene_proc(HWND window, UINT m, WPARAM w, LPARAM l) {
  switch (m) {
    case WM_ERASEBKGND: return 1;
    case WM_PAINT: show_picture(window); return 0;
    case WM_NCHITTEST: return HTTRANSPARENT; // the whole picture moves the window
    case WM_TIMER: step(); return 0;
    case WM_COMMAND:
      if (HIWORD(w) == BN_CLICKED && (HWND)l != tick) { if (mode == WORK) given_up = true; PostMessageW(frame, WM_COMMAND, (HWND)l == go ? IDOK : IDCANCEL, 0); }
      return 0;
  }
  return DefWindowProcW(window, m, w, l);
}

/** NSIS's window: no title bar to look at, but it's still there for Alt+Tab, Alt+Space and the taskbar. */
static LRESULT CALLBACK frame_proc(HWND window, UINT m, WPARAM w, LPARAM l, UINT_PTR, DWORD_PTR) {
  switch (m) {
    case WM_NCCALCSIZE: if (w) return 0; break;
    case WM_NCPAINT: return 0;
    case WM_NCACTIVATE: return DefSubclassProc(window, m, w, -1);
    case WM_ERASEBKGND: return 1;
    case WM_NCHITTEST: return HTCAPTION;
    case WM_DPICHANGED: scale = LOWORD(w) / 96.0f; go_box = {}; fit(false, (const RECT*)l); return 0;
    case WM_COMMAND: // on the last page both buttons mean the same, but NSIS only listens to one of them
      if (mode == SAY && LOWORD(w) <= IDCANCEL) w = IsWindowEnabled(GetDlgItem(window, IDOK)) ? IDOK : IDCANCEL;
      break;
    case WM_NEXTDLGCTL: if (l && !IsWindowVisible((HWND)w)) { SetFocus(main_control()); return 0; } break; // NSIS minds its own hidden buttons
    case WM_NCDESTROY: RemoveWindowSubclass(window, frame_proc, 0); break;
    case NEXT_PAGE: {
      LRESULT stays = DefSubclassProc(window, m, w, l);
      if (!stays) { left_page = true; left_by = (int)w; }
      return stays;
    }
  }
  return DefSubclassProc(window, m, w, l);
}
/** NSIS shows its own page when it's ready. It can't. If the whole window is still hidden Windows doesn't ask, so step() looks too. */
static LRESULT CALLBACK page_proc(HWND window, UINT m, WPARAM w, LPARAM l, UINT_PTR, DWORD_PTR) {
  if (m == WM_WINDOWPOSCHANGING) ((WINDOWPOS*)l)->flags &= ~SWP_SHOWWINDOW;
  if (m == WM_NCDESTROY) { page = nullptr; RemoveWindowSubclass(window, page_proc, 0); }
  return DefSubclassProc(window, m, w, l);
}

static void pump(DWORD ms, bool (*done)()) {
  ULONGLONG end = GetTickCount64() + ms; MSG msg;
  while (!done() && GetTickCount64() < end) {
    MsgWaitForMultipleObjects(0, nullptr, FALSE, 30, QS_ALLINPUT);
    while (PeekMessageW(&msg, nullptr, 0, 0, PM_REMOVE)) if (!IsDialogMessageW(frame, &msg)) { TranslateMessage(&msg); DispatchMessageW(&msg); }
  }
}

// ---- What hooks.nsh calls ----

/** Open "<1 to keep the hut lit, 0 to put it out as the bar fills>" */
PLUGIN(Open) {
  wchar_t hut[8]; pop(stack, hut, 8); keep_hut = hut[0] != '0'; frame = parent; since = last = moved = GetTickCount64();
  extra->keep(self, [](int why) -> UINT_PTR { if (!why) stop_drawing(); return 0; });
  BOOL moves = TRUE; SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, &moves, 0); still = !moves;
  scale = GetDpiForWindow(frame) / 96.0f; start_drawing();

  for (HWND child = GetWindow(frame, GW_CHILD); child; child = GetWindow(child, GW_HWNDNEXT)) ShowWindow(child, SW_HIDE);
  DestroyWindow(GetDlgItem(frame, NSIS_BACK)); // the only one NSIS would show again
  WNDCLASSW kind = { 0, scene_proc, 0, 0, self, nullptr, LoadCursorW(nullptr, IDC_ARROW), nullptr, nullptr, L"SwifScene" }; RegisterClassW(&kind);
  scene = CreateWindowExW(WS_EX_CONTROLPARENT, L"SwifScene", L"", WS_CHILD | WS_VISIBLE | WS_CLIPCHILDREN, 0, 0, 10, 10, frame, nullptr, self, nullptr);
  auto add = [](const wchar_t* kind, const wchar_t* text, DWORD style, int id) {
    HWND c = CreateWindowExW(0, kind, text, WS_CHILD | style, 0, 0, 10, 10, scene, (HMENU)(INT_PTR)id, self, nullptr);
    SetWindowSubclass(c, control_proc, 0, 0); return c;
  };
  mark = add(L"STATIC", L"swif", SS_NOPREFIX, 100); head = add(L"STATIC", L"", SS_NOPREFIX, 101);
  go = add(L"BUTTON", L"", WS_TABSTOP | BS_DEFPUSHBUTTON, IDOK); no = add(L"BUTTON", L"", WS_TABSTOP, IDCANCEL);
  tick = add(L"BUTTON", L"", WS_TABSTOP | BS_AUTOCHECKBOX, 102); note = add(L"STATIC", L"", SS_NOPREFIX, 103);
  bar = add(PROGRESS_CLASSW, L"", 0, 104); shut = add(L"BUTTON", L"Close", WS_TABSTOP, 105);

  SetWindowSubclass(frame, frame_proc, 0, 0);
  BOOL dark = TRUE; DwmSetWindowAttribute(frame, 20, &dark, sizeof dark); // the menu on Alt+Space
  int round = 2; DwmSetWindowAttribute(frame, 33, &round, sizeof round); COLORREF edge = RGB(0x1c, 0x3a, 0x55); DwmSetWindowAttribute(frame, 34, &edge, sizeof edge); // Windows 11
  MARGINS shadow = { 0, 0, 0, 1 }; DwmExtendFrameIntoClientArea(frame, &shadow);
  fit(true, nullptr); SetTimer(scene, 1, 33, nullptr);
}

/** Ask "<headline>" "<button>" "<second button>" "<tick>" "<ticked: 0 or 1>" "<note>": waits for an answer.
    Leaves "1" on the stack for the button and "0" when it was closed. */
PLUGIN(Ask) {
  wchar_t text[600], ticked[8];
  for (HWND control : { head, go, no, tick }) { pop(stack, text, 600); SetWindowTextW(control, text); }
  pop(stack, ticked, 8); Button_SetCheck(tick, ticked[0] == '1'); pop(stack, text, 600); SetWindowTextW(note, text);
  mode = ASK; arrange(); redraw(); left_page = false; left_by = 0;
  // NSIS throws this window away when the page is over, so it gets one that doesn't matter.
  SendMessageW(frame, PAGE_READY, (WPARAM)CreateWindowExW(0, L"STATIC", L"", WS_CHILD, 0, 0, 0, 0, frame, nullptr, self, nullptr), 0);
  SetFocus(go); pump(INFINITE, [] { return left_page; });
  push(stack, size, left_by == 1 ? L"1" : L"0");
}

/** Leaves "1" on the stack if the tick is on. */
PLUGIN(Ticked) { push(stack, size, Button_GetCheck(tick) == BST_CHECKED ? L"1" : L"0"); }

/** Work "<headline>" "<what it's doing>" "<what to say if it takes a while>": call it when NSIS shows its progress page. */
PLUGIN(Work) {
  wchar_t text[600]; pop(stack, text, 600); SetWindowTextW(head, text); pop(stack, text, 600); SetWindowTextW(note, text); if (!text[0]) GetWindowTextW(head, text, 600); SetWindowTextW(bar, text); pop(stack, slow, 200);
  if (left_by == 1) { GetWindowRect(go, &go_box); MapWindowPoints(nullptr, scene, (POINT*)&go_box, 2); morph = still ? 1.0f : 0.0f; }
  page = FindWindowExW(frame, nullptr, L"#32770", nullptr); if (page) { SetWindowSubclass(page, page_proc, 0, 0); SetWindowPos(page, HWND_BOTTOM, -20000, 0, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE | SWP_HIDEWINDOW); }
  mode = WORK; moving = true; at = 0; begun = moved = last = GetTickCount64(); arrange(); SetFocus(bar); redraw();
}

/** Leaves "1" on the stack if the person closed it halfway, which works while it's downloading. */
PLUGIN(GivenUp) { push(stack, size, given_up ? L"1" : L"0"); }

/** Fills the bar the rest of the way. */
PLUGIN(Fill) { moving = false; pump(3000, [] { return at >= 1; }); }

/** Say "<headline>" "<why>" "<button>": the last word, with one button that closes. */
PLUGIN(Say) {
  wchar_t text[600]; for (HWND control : { head, note, go }) { pop(stack, text, 600); SetWindowTextW(control, text); }
  mode = SAY; over = nullptr; arrange(); EnableWindow(shut, TRUE); SetFocus(go); redraw(); NotifyWinEvent(EVENT_SYSTEM_ALERT, head, OBJID_CLIENT, CHILDID_SELF);
}

static BY_HANDLE_FILE_INFORMATION wanted; static bool appeared;
/** The same file can have more than one path, so files are compared, not names. */
static bool which(const wchar_t* path, BY_HANDLE_FILE_INFORMATION& file) {
  HANDLE h = CreateFileW(path, 0, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, nullptr, OPEN_EXISTING, 0, nullptr);
  if (h == INVALID_HANDLE_VALUE) return false;
  bool got = GetFileInformationByHandle(h, &file); CloseHandle(h); return got;
}
static BOOL CALLBACK is_it(HWND window, LPARAM) {
  DWORD id; wchar_t path[MAX_PATH]; DWORD n = MAX_PATH; BY_HANDLE_FILE_INFORMATION file; if (!IsWindowVisible(window) || !GetWindowThreadProcessId(window, &id)) return TRUE;
  if (HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, id)) {
    if (QueryFullProcessImageNameW(process, 0, path, &n) && which(path, file)) appeared = file.nFileIndexLow == wanted.nFileIndexLow && file.nFileIndexHigh == wanted.nFileIndexHigh && file.dwVolumeSerialNumber == wanted.dwVolumeSerialNumber;
    CloseHandle(process);
  }
  return !appeared;
}
/** Await "<note>" "<exe>": stays until that program has a window, so there's never a moment with nothing on screen. */
PLUGIN(Await) {
  wchar_t text[600]; pop(stack, text, 600); SetWindowTextW(note, text); pop(stack, text, 600); appeared = !which(text, wanted);
  pump(8000, [] { EnumWindows(is_it, 0); return appeared; });
}
/** Lets the program about to start come to the front. */
PLUGIN(LetForward) { AllowSetForegroundWindow(ASFW_ANY); }

/** Whether anybody has this program open, and closing it if asked. */
static bool running(const wchar_t* exe, bool close) {
  DWORD session; wchar_t key[CCH_RM_SESSION_KEY + 1] = {}; UINT need = 0, room = 0; DWORD why; bool open = false;
  if (RmStartSession(&session, 0, key)) return false;
  if (!RmRegisterResources(session, 1, &exe, 0, nullptr, 0, nullptr)) {
    open = RmGetList(session, &need, &room, nullptr, &why) == ERROR_MORE_DATA;
    if (open && close && !(why & RmRebootReasonPermissionDenied)) open = RmShutdown(session, RmForceShutdown, nullptr) != 0;
  }
  RmEndSession(session); return open;
}
/** Running "<exe>": leaves "1" on the stack if it is. */
PLUGIN(Running) { wchar_t exe[MAX_PATH]; pop(stack, exe, MAX_PATH); push(stack, size, running(exe, false) ? L"1" : L"0"); }
/** Quit "<exe>": closes it. */
PLUGIN(Quit) { wchar_t exe[MAX_PATH]; pop(stack, exe, MAX_PATH); running(exe, true); }

BOOL WINAPI DllMain(HINSTANCE module, DWORD, void*) { self = module; return TRUE; }
