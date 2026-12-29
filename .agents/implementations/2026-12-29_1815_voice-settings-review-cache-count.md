# 2026-12-29T18:15+08:00 — Review voice settings and correct preview-cache documentation

Third-party review of the English/Chinese voice-settings round found the requirement covered and no functional, type, security, or performance defect in the changed runtime paths.

Confirmed checks:
- Inspected the complete diff and all production callers of `voice`, `chineseVoice`, `groupWordsByVoice`, and the preview pair.
- Browser migration check: legacy `{ voice: "zh-CN-YunxiNeural" }` renders English `en-US-AvaNeural` and Chinese `zh-CN-YunxiNeural`.
- Browser preview-switch check with intercepted TTS requests: Chinese preview used the selected Chinese voice and a Chinese sentence; switching to English used `en-US-AvaNeural` and an English sentence, with no page errors.
- `pnpm check` passed: 91 test files / 1028 tests, TypeScript, production build, and production smoke.

One documentation issue in this round was fixed: `FUTURE.md` still said the preview cache had a worst case of about 60 files after Chinese preview expanded to six lines. It now states 78 files (`12 × 5 + 3 × 6`) and no longer describes only English filename slugs.

No out-of-scope code was changed.
