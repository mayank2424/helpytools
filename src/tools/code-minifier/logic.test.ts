import { describe, it, expect } from 'vitest';
import { minifyCss, minifyHtml, minifyJs, byteLength } from './logic';

describe('css minifier', () => {
  it('removes comments and whitespace but keeps meaningful spaces', () => {
    const css = `/* header */
.a :hover , .b > .c ~ .d + .e {
  color : red ;
  width: calc(100% - 2 * 10px);
  content: "  keep   this  ";
  background: url( "a b.png" ) , url(img/x.png);
  margin: 0 auto !important;
}
@media screen and (max-width: 600px) { .a { display: none; } }`;
    expect(minifyCss(css)).toBe('.a :hover,.b>.c~.d+.e{color:red;width:calc(100% - 2 * 10px);content:"  keep   this  ";background:url("a b.png"),url(img/x.png);margin:0 auto!important}@media screen and (max-width:600px){.a{display:none}}');
  });
  it('keeps license comments when asked', () => {
    expect(minifyCss('/*! MIT */ a { b: c }', true)).toBe('/*! MIT */a{b:c}');
    expect(minifyCss('/*! MIT */ a { b: c }')).toBe('a{b:c}');
  });
  it('reports unclosed comments and strings', () => {
    expect(() => minifyCss('a { b: c } /* oops')).toThrow('This CSS has a comment that is never closed (starting at line 1).');
    expect(() => minifyCss('a {\n content: "x\n}')).toThrow('This CSS has a string that is never closed (line 2).');
  });
});

describe('html minifier', () => {
  it('collapses whitespace safely and keeps raw blocks', () => {
    const html = `<!DOCTYPE html>
<html>
  <head>
    <!-- a comment -->
    <!--[if IE]><p>old</p><![endif]-->
    <style>
      a { color : red ; }
    </style>
  </head>
  <body   class="x  y" >
    <p>Hello   <b>big</b>   <i>world</i> !</p>
    <pre>  keep
   this  </pre>
    <textarea>  and   this </textarea>
    <script>if (a  <  b) {  go();  }</script>
  </body>
</html>`;
    expect(minifyHtml(html, { minifyStyles: true })).toBe('<!DOCTYPE html><html><head><!--[if IE]><p>old</p><![endif]--><style>a{color:red}</style></head><body class="x  y"><p>Hello <b>big</b> <i>world</i> !</p><pre>  keep\n   this  </pre><textarea>  and   this </textarea><script>if (a  <  b) {  go();  }</script></body></html>');
  });
  it('can keep comments', () => {
    expect(minifyHtml('<p> a </p>\n<!-- x -->', { keepComments: true })).toBe('<p>a</p><!-- x -->');
  });
});

describe('js minifier', () => {
  it('minifies with terser', async () => {
    const code = '/*! keep me */\nfunction add(first, second) {\n  // sum\n  return first + second;\n}\nconsole.log(add(1, 2));';
    expect(await minifyJs(code, { keepLicense: false, mangle: true, module: false })).toBe('function add(d,n){return d+n}console.log(add(1,2));');
    expect(await minifyJs(code, { keepLicense: true, mangle: true, module: false })).toBe('/*! keep me */\nfunction add(d,n){return d+n}console.log(add(1,2));');
  });
  it('reports syntax errors', async () => {
    await expect(minifyJs('let a = ;', { keepLicense: false, mangle: true, module: false })).rejects.toThrow('This JavaScript could not be parsed at line 1, column 9: Unexpected token: punc (;).');
  });
  it('counts bytes', () => {
    expect(byteLength('café')).toBe(5);
  });
});
