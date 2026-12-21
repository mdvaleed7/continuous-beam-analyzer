import fs from 'fs';
import path from 'path';
import { escapeHtml } from '../components/reportCss';

describe('Report HTML escaping and popup hardening', () => {
    test('escapeHtml neutralizes HTML tags, quotes, and ampersands', () => {
        expect(escapeHtml('<script>alert("x")</script>')).toBe(
            '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
        );
        expect(escapeHtml("A & 'B' > C")).toBe('A &amp; &#39;B&#39; &gt; C');
        expect(escapeHtml(null)).toBe('');
        expect(escapeHtml(undefined)).toBe('');
    });

    test('all *ReportGenerator.ts window.open(_blank) calls pass noopener,noreferrer', () => {
        const compDir = path.resolve(__dirname, '../components');
        const files = fs.readdirSync(compDir).filter(f => f.endsWith('ReportGenerator.ts'));
        expect(files.length).toBeGreaterThanOrEqual(7);

        for (const file of files) {
            const content = fs.readFileSync(path.join(compDir, file), 'utf8');
            const matches = content.match(/window\.open\([^)]*\)/g) ?? [];
            for (const call of matches) {
                if (call.includes("'_blank'") || call.includes('"_blank"')) {
                    expect(call).toContain('noopener,noreferrer');
                }
            }
        }
    });
});
