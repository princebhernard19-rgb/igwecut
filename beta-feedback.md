# IgweCut beta testing guide

IgweCut is in public beta at https://igwecut.pages.dev/welcome/. This guide
collects tester feedback in a consistent format so issues can be triaged and
fixed in priority order.

## Reply templates

**When a tester gives general praise:**
> Thank you 🙏🏾 Please help me properly — which feature did you try, and was
> there anything that confused you or didn't work? Honest one, no sugar-coating.

**When a tester reports a problem:**
> Thank you, this is exactly what I need 🙏🏾 Please tell me: 1) phone or laptop,
> and which browser? 2) What were you doing when it happened? 3) Can you send a
> screenshot or screen recording? I'll fix it.

**When a tester requests a feature:**
> Noted 👑 What would you use it for — the kind of video you make? That helps me
> build it the right way.

**When a tester struggles on a phone:**
> Thank you for testing 🙏🏾 IgweCut works on phones, and Chrome on Android
> exports most reliably. On iPhone, export can be limited depending on the
> iOS version. Please tell me your phone and browser so I can look into it.

**Follow-up after a fix:**
> Update 👑⚡ I fixed the issue you reported. Same link:
> https://igwecut.pages.dev/welcome/ Please try again and tell me if it's clean now.

## Information to capture from every tester

- Device and browser (phone/laptop, Chrome/Edge/Safari/other)
- Clip used (talking head, product, music, length)
- Features tried (captions, text to speech, voiceover, stickers, background
  removal, chroma key, templates, transitions, export)
- What worked, what broke or confused them, and any feature they wished for
- Whether export finished and downloaded without a watermark
- Screenshot or screen recording for anything broken

## Feedback log

| Date | Tester | Device/browser | Tried | Worked | Broke/confused | Wished for | Priority | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |

Priority: **blocker** = cannot open, edit or export; **confusing** = works but
the tester got stuck; **wish** = new feature request. Blockers are fixed
first, then confusion reported by more than one tester, then wishes.

## Known beta limitations

- Projects and media stay in each visitor's own browser during the beta.
  Accounts and cloud sync will be integrated upon successful beta testing.
- The editor works on phones and desktop. Chrome on Android exports most
  reliably; iPhone Safari export can be limited on some iOS versions.
- First use of auto captions, text to speech and background removal
  downloads the AI model once; it is then cached by the browser. Wi-Fi is
  recommended for the first download on a phone.
- Background removal works best when a person is clearly in frame.
- Export runs in real time, so the tab must stay open and in front.

## Five-minute smoke test

1. Open https://igwecut.pages.dev/welcome/, start a new project and add a
   short talking-head clip.
2. Turn on background removal and check the edges around hair, ears and
   hands, and whether the preview stays smooth.
3. Add auto captions and one template, then export.
4. Confirm the export downloads, plays, and has no watermark.
5. Record anything slow or confusing in the feedback log.
