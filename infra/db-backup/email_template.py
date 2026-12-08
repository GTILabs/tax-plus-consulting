"""HTML + plain-text backup emails in the TaxPlus style (navy #0D2354, gold #F3C913).

Table layout with inline styles only, so it renders the same in Gmail, Yahoo and Outlook.
"""

from html import escape

NAVY = "#0D2354"
GOLD = "#F3C913"
INK = "#151B2E"
MUTED = "#5A6378"
LINE = "#DDE3EE"
SOFT = "#F4F6FB"
FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

STYLES = {
    "ok": {"badge": "BERHASIL", "icon": "✓", "color": "#0F7B45", "bg": "#E6F4EC"},
    "fail": {"badge": "GAGAL", "icon": "!", "color": "#B42318", "bg": "#FDECEA"},
}


def _rows(details: list[tuple[str, str]]) -> str:
    out = []
    for i, (label, value) in enumerate(details):
        border = "" if i == len(details) - 1 else f"border-bottom:1px solid {LINE};"
        out.append(
            f'<tr><td style="padding:12px 16px;{border}color:{MUTED};font-size:13px;width:38%;vertical-align:top">{escape(label)}</td>'
            f'<td style="padding:12px 16px;{border}color:{INK};font-size:14px;font-weight:600;word-break:break-all">{escape(value)}</td></tr>'
        )
    return "".join(out)


def _button(label: str, href: str) -> str:
    return (
        f'<a href="{escape(href)}" style="display:inline-block;background:{NAVY};color:#ffffff;text-decoration:none;'
        f'font-weight:700;font-size:14px;padding:12px 22px;border-radius:8px">{escape(label)}</a>'
    )


def render(
    *,
    status: str,
    environment: str,
    headline: str,
    intro: str,
    details: list[tuple[str, str]],
    action: tuple[str, str] | None = None,
    error: str | None = None,
    steps: list[str] | None = None,
    footer: str,
) -> tuple[str, str]:
    """Returns (html, text) for one notification."""
    s = STYLES[status]
    error_html = (
        f'<p style="margin:24px 0 8px;font-size:13px;font-weight:700;color:{INK}">Pesan error</p>'
        f'<pre style="margin:0;padding:14px 16px;background:#1B2238;color:#F5F7FB;border-radius:8px;font-size:12.5px;'
        f'line-height:1.5;white-space:pre-wrap;word-break:break-word;font-family:Menlo,Consolas,monospace">{escape(error)}</pre>'
        if error
        else ""
    )
    steps_html = (
        f'<p style="margin:24px 0 8px;font-size:13px;font-weight:700;color:{INK}">Yang perlu dilakukan</p>'
        f'<ol style="margin:0;padding-left:20px;color:{INK};font-size:14px;line-height:1.6">'
        + "".join(f'<li style="margin-bottom:4px">{escape(step)}</li>' for step in steps)
        + "</ol>"
        if steps
        else ""
    )
    action_html = f'<div style="margin-top:28px">{_button(*action)}</div>' if action else ""

    html = f"""<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>{escape(headline)}</title></head>
<body style="margin:0;padding:0;background:{SOFT};font-family:{FONT}">
<div style="display:none;max-height:0;overflow:hidden">{escape(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{SOFT}">
<tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid {LINE}">
    <tr><td style="background:{NAVY};padding:22px 28px;border-bottom:4px solid {GOLD}">
      <span style="color:#ffffff;font-size:18px;font-weight:800;letter-spacing:.2px">TaxPlus</span>
      <span style="color:{GOLD};font-size:18px;font-weight:800"> Consulting</span>
      <div style="color:#AEB9D2;font-size:12px;margin-top:4px;letter-spacing:.6px;text-transform:uppercase">Backup Database Harian</div>
    </td></tr>
    <tr><td style="padding:32px 28px 8px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:44px;height:44px;border-radius:22px;background:{s['bg']};color:{s['color']};font-size:22px;font-weight:800;text-align:center;vertical-align:middle">{s['icon']}</td>
        <td style="padding-left:14px">
          <span style="display:inline-block;background:{s['bg']};color:{s['color']};font-size:11px;font-weight:800;letter-spacing:.8px;padding:4px 10px;border-radius:999px">{s['badge']}</span>
          <span style="display:inline-block;background:{SOFT};color:{NAVY};font-size:11px;font-weight:800;letter-spacing:.8px;padding:4px 10px;border-radius:999px;margin-left:4px">{escape(environment.upper())}</span>
        </td>
      </tr></table>
      <h1 style="margin:18px 0 8px;color:{NAVY};font-size:22px;line-height:1.3">{escape(headline)}</h1>
      <p style="margin:0;color:{MUTED};font-size:15px;line-height:1.6">{escape(intro)}</p>
    </td></tr>
    <tr><td style="padding:20px 28px 32px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid {LINE};border-radius:10px;border-collapse:separate">{_rows(details)}</table>
      {error_html}{steps_html}{action_html}
    </td></tr>
    <tr><td style="background:{SOFT};padding:18px 28px;border-top:1px solid {LINE};color:{MUTED};font-size:12px;line-height:1.6">{escape(footer)}</td></tr>
  </table>
  <p style="margin:16px 0 0;color:#9AA3B5;font-size:11px">Email otomatis dari sistem backup TaxPlus di AWS. Tidak perlu dibalas.</p>
</td></tr></table>
</body></html>"""

    lines = [headline, "", intro, ""]
    lines += [f"{label:<16}: {value}" for label, value in details]
    if error:
        lines += ["", "Pesan error:", error]
    if steps:
        lines += ["", "Yang perlu dilakukan:"] + [f"{i}. {step}" for i, step in enumerate(steps, 1)]
    if action:
        lines += ["", f"{action[0]}: {action[1]}"]
    lines += ["", footer]
    return html, "\n".join(lines)
