import { describe, expect, it } from 'vitest';
import { extract, readsLikeText, type Kind } from '../src/ui-copy/extract.js';

const texts = (kind: Kind, source: string, file = 'a.tsx') =>
  extract(kind, file, source).map((l) => l.text);

describe('text in TypeScript', () => {
  it('reads an element as one line, with values and inline elements in place', () => {
    expect(
      texts(
        'tsx',
        'const a = <p>\n  Hello <b>there</b>, {name}.{" "}\n  It&apos;s {`day ${n}`}<br/>now</p>;',
      ),
    ).toEqual(['Hello there, […]. It’s day […] now']);
  });
  it('reads text nested in an expression apart from the text around it', () => {
    expect(
      texts('tsx', 'const a = <p>Before {ok ? "Yes it is" : <b>Not at all</b>} after</p>;'),
    ).toEqual(['Before […] after', 'Yes it is', 'Not at all']);
  });
  it('leaves comments out and shows a joined value as a slot', () => {
    expect(
      texts('tsx', 'const a = <p>{/* note */}Hello there</p>; const b = "Hello " + name;'),
    ).toEqual(['Hello there', 'Hello […]']);
  });
  it('reads readable attributes and leaves code attributes', () => {
    expect(
      texts(
        'tsx',
        'const a = <img alt="A red fox" className="Big box" label={open ? "Close it" : "Open"} size="lg" />;',
      ),
    ).toEqual(['A red fox', 'Close it', 'Open']);
  });
  it('reads the name of a component or an object, not of a form field or an icon', () => {
    expect(
      texts(
        'tsx',
        'const a = [<Row name="New collection" />, <input name="Big Box" />, <Svg name="mail-open" />, { name: "All sources" }];',
      ),
    ).toEqual(['New collection', 'All sources']);
  });
  it('reads messages in plain code, joined strings included', () => {
    expect(
      texts(
        'tsx',
        'notify("Couldn’t save. " + "Try again."); const m = found ?? "Nothing here"; let t = a || "No title";',
        'a.ts',
      ),
    ).toEqual(['Couldn’t save. Try again.', 'Nothing here', 'No title']);
  });
  it('reads a message that is assigned', () => {
    expect(
      texts('tsx', 'el.textContent = hidden ? `Image hidden: ${alt}` : "Image hidden";', 'a.ts'),
    ).toEqual(['Image hidden: […]', 'Image hidden']);
  });
  it('leaves strings only code reads', () => {
    const code = `
      import x from 'Some Module';
      export { y } from 'Other Module';
      type T = 'Big Name';
      console.log('Started the job');
      throw new Error('Something broke here');
      if (key === 'Arrow Down') el.className = 'Big Box';
      switch (k) { case 'Page Up': break; }
      const o = { 'Quoted Key': 1, className: 'Big Box' };
      o['Quoted Key'];
      new Date('Jan 1');
      const s = 'primary', p = '/sign-in', u = 'https://Example.com/a b';`;
    expect(texts('tsx', code, 'a.ts')).toEqual(['Jan 1']);
  });
  it('reads each piece of an email built as HTML', () => {
    expect(
      texts(
        'tsx',
        'const m = `<h1>Welcome</h1><p style="x">You were invited by ${who}</p>`;',
        'a.ts',
      ),
    ).toEqual(['Welcome', 'You were invited by […]']);
  });
  it('says where each line is', () => {
    expect(extract('tsx', 'a.tsx', '\n\nconst a = <p>Hello there</p>;')).toEqual([
      { file: 'a.tsx', line: 3, text: 'Hello there' },
    ]);
  });
  it('knows words for a person from code values', () => {
    for (const s of ['Try again', 'Saved', 'Loading…', '[…] new stories', 'two more words here'])
      expect(readsLikeText(s), s).toBe(true);
    for (const s of [
      'primary',
      'ArrowDown',
      '/sign-in',
      'a/b',
      '12px wide',
      '[…]',
      '[…] 1',
      'x: y; z a',
      'flex row',
    ])
      expect(readsLikeText(s), s).toBe(false);
  });
});

describe('text in other files', () => {
  it('reads HTML text and the page description, not styles, scripts or comments', () => {
    expect(
      texts(
        'html',
        '<!-- Not this one -->\n<style>.a { color: red }</style><script>var Big = 1</script>\n<meta name="description" content="All your news" />\n<h1>Hello {{ .Name }}</h1><p>Read <a href="x">this page</a> now.</p><p>1</p>',
        'a.html',
      ),
    ).toEqual(['All your news', 'Hello […]', 'Read this page now.']);
  });
  it('reads the names and description of the web manifest', () => {
    expect(
      texts(
        'manifest',
        '{\n"name": "News reader",\n"start_url": "/",\n"description": "All your news"}',
        'm',
      ),
    ).toEqual(['News reader', 'All your news']);
  });
  it('reads messages a migration raises, not short codes', () => {
    expect(
      texts(
        'sql',
        "raise exception 'you can''t remove the last %', x;\nraise exception 'not allowed';\nraise exception 'the row_id does not match this one';",
        'a.sql',
      ),
    ).toEqual(['you can’t remove the last […]']);
  });
  it('reads Python strings, not docstrings, logs or raised errors', () => {
    expect(
      texts(
        'python',
        '"""A long docstring here."""\nlog.info("Started this job")\n    raise ValueError("Something is wrong")\nT = f"You have {n} unread newsletters"\nU = \'<p>Too large</p>\'\nV = "key"',
        'a.py',
      ),
    ).toEqual(['You have […] unread newsletters', 'Too large']);
  });
});
