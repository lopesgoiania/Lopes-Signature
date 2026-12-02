import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function campaignPages(root, dist, origin, footer) {
  const manifest = JSON.parse(await readFile(path.join(root, 'campaigns/manifest.json'), 'utf8'));
  const launchIds = JSON.parse(await readFile(path.join(root, '../api-server/src/lib/signature-launches.json'), 'utf8'));
  const routes = [];
  for (const { slug, propertyId, card, leadMode } of manifest) {
    const route = `/${slug}`;
    const url = new URL(route, origin).href;
    const image = new URL(card?.images?.[0] || `/campanhas/${slug}/assets/fachada.webp`, origin).href;
    let html = await readFile(path.join(root, 'campaigns', slug, 'index.html'), 'utf8');
    const legacyFooters = [...html.matchAll(/<footer\b[^>]*>([\s\S]*?)<\/footer>/g)];
    if (legacyFooters.length !== 1) throw new Error('Rodapé de origem inválido: ' + slug);
    const productNotes = Array.from(legacyFooters[0][1].replace(/<details\b[\s\S]*?<\/details>/g, '').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g), match => '<p>' + match[1] + '</p>').join('');
    const notes = productNotes ? '<aside class="signature-product-notes" aria-label="Informações do empreendimento">' + productNotes + '</aside>' : '';
    html = html.replace(legacyFooters[0][0], () => notes + footer)
      .replace(/href="#privacidade"/g, 'href="/politica-de-privacidade"')
      .replace('</head>', '<link rel="stylesheet" href="/signature-footer.css"><script defer src="/signature-footer-year.js"></script></head>');
    const id = launchIds[propertyId];
    if (!id && leadMode !== 'general') throw new Error('Lançamento sem código 100Bug: ' + slug);
    html = html.replace(/<form[^>]*id="form_contato"[^>]*>/, form => id ? form + '<input type="hidden" name="100bug_id_lanc" value="' + id + '">' : form)
      .replace('</head>', '<script defer src="/signature-tracking.js"></script></head>');
    const title = html.match(/<title>(.*?)<\/title>/s)[1];
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
    if (!/<meta name="robots"/.test(html)) html = html.replace('</head>', '<meta name="robots" content="index,follow,max-image-preview:large"></head>');
    html = html.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="index,follow,max-image-preview:large">')
      .replace('<head>', `<head>\n  <base href="/campanhas/${slug}/">`)
      .replace(/href="#([^"]*)"/g, `href="${route}#$1"`)
      .replace('</head>', `<link rel="canonical" href="${url}">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Lopes Signature">\n<meta property="og:locale" content="pt_BR">\n<meta property="og:title" content="${title}">\n<meta property="og:description" content="${description}">\n<meta property="og:url" content="${url}">\n<meta property="og:image" content="${image}">\n<meta name="twitter:card" content="summary_large_image">\n</head>`);
    await writeFile(path.join(dist, `${slug}.html`), html);
    routes.push(route);
  }
  return routes;
}
