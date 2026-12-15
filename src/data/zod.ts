import { z } from "zod";

// The Content Security Policy forbids eval (docs/adr/0020-security-headers.md). Zod would otherwise
// probe it with `new Function` on its first parse, which the browser reports as a violation even
// though Zod catches the error. Every schema of the data layer imports z from here.
z.config({ jitless: true });

export { z };
