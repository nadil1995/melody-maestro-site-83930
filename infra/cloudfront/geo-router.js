// CloudFront Function (cloudfront-js-2.0), viewer-request event.
// Attached to BOTH distributions (lflauto.co.uk and lflauto.com).
//
// 1. Sends apex-domain requests to www (301).
// 2. Sends visitors to the site for their country (302):
//      visitors in Sri Lanka on lflauto.co.uk -> lflauto.com   (classes and events in Sri Lanka)
//      everyone else on lflauto.com           -> lflauto.co.uk (online lessons, worldwide)
//    Search engine crawlers, and visitors who picked a site with the footer
//    switcher (?lf_site=stay, then remembered in a cookie), are never redirected.
// 3. Maps page routes to their prerendered files: / -> /index.html,
//    /about -> /about.html, /blog/my-post -> /blog/my-post.html.
//    A route with no prerendered file gets index.html through the
//    distribution's 403/404 error response, and the React app takes over.
//
// The viewer country comes from the CloudFront-Viewer-Country header, which the
// distribution must forward via its origin request policy (see infra/terraform).

// ---- Settings -------------------------------------------------------------
var GEO_REDIRECTS_ENABLED = true;
var SRI_LANKA_COUNTRIES = ['LK'];
var SITES = {
    uk: 'www.lflauto.co.uk',
    global: 'www.lflauto.com'
};
var APEX = {
    'lflauto.co.uk': 'www.lflauto.co.uk',
    'lflauto.com': 'www.lflauto.com'
};
var STAY_PARAM = 'lf_site';
var STAY_COOKIE = 'lf_site';
var STAY_DAYS = 90;
var BOT_PATTERN = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|linkedinbot|embedly|lighthouse|google-inspectiontool|ahrefs|semrush/i;
// ---------------------------------------------------------------------------

function siteForHost(host) {
    if (host === SITES.uk) return 'uk';
    if (host === SITES.global) return 'global';
    return null;
}

function buildQuery(querystring, skip) {
    var parts = [];
    for (var key in querystring) {
        if (key === skip) continue;
        var entry = querystring[key];
        var values = entry.multiValue ? entry.multiValue : [entry];
        for (var i = 0; i < values.length; i++) {
            var v = values[i].value;
            parts.push(v === '' ? key : key + '=' + v);
        }
    }
    return parts.length ? '?' + parts.join('&') : '';
}

function redirect(status, location, cookies) {
    var response = {
        statusCode: status,
        statusDescription: status === 301 ? 'Moved Permanently' : 'Found',
        headers: {
            location: { value: location },
            'cache-control': { value: status === 301 ? 'max-age=86400' : 'no-store' }
        }
    };
    if (cookies) response.cookies = cookies;
    return response;
}

function isAppRoute(uri) {
    var last = uri.substring(uri.lastIndexOf('/') + 1);
    return last.indexOf('.') === -1;
}

function fileForRoute(uri) {
    if (!isAppRoute(uri)) return uri;
    var path = uri;
    while (path.length > 1 && path.charAt(path.length - 1) === '/') {
        path = path.substring(0, path.length - 1);
    }
    if (path === '/' || path === '') return '/index.html';
    return path + '.html';
}

function handler(event) {
    var request = event.request;
    var headers = request.headers;
    var host = headers.host ? headers.host.value.toLowerCase() : '';
    var query = request.querystring || {};

    // 1. Apex -> www
    if (APEX[host]) {
        return redirect(301, 'https://' + APEX[host] + request.uri + buildQuery(query, null));
    }

    var site = siteForHost(host);

    // 2a. Visitor chose this site with the footer switcher: remember it.
    if (query[STAY_PARAM] && query[STAY_PARAM].value === 'stay') {
        return redirect(302, 'https://' + host + request.uri + buildQuery(query, STAY_PARAM), {
            lf_site: {
                value: 'stay',
                attributes: 'Path=/; Max-Age=' + (STAY_DAYS * 86400) + '; Secure; SameSite=Lax'
            }
        });
    }

    // 2b. Geo redirect
    var cookies = request.cookies || {};
    var chosen = cookies[STAY_COOKIE] && cookies[STAY_COOKIE].value === 'stay';
    var ua = headers['user-agent'] ? headers['user-agent'].value : '';
    var country = headers['cloudfront-viewer-country'] ? headers['cloudfront-viewer-country'].value : '';

    if (GEO_REDIRECTS_ENABLED && site && country && !chosen && !BOT_PATTERN.test(ua)) {
        var inSriLanka = SRI_LANKA_COUNTRIES.indexOf(country) !== -1;
        var target = null;
        if (site === 'uk' && inSriLanka) target = SITES.global;
        if (site === 'global' && !inSriLanka) target = SITES.uk;
        if (target) {
            return redirect(302, 'https://' + target + request.uri + buildQuery(query, null));
        }
    }

    // 3. Page routes -> prerendered files
    request.uri = fileForRoute(request.uri);
    return request;
}
