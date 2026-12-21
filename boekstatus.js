// Boekstatus op de oogstposts (sinds 21 december 2026).
//
// Elke boekkaart heeft een knop "Zet op mijn leeslijst" die naar
// voetnoot.k83n.net/leeslijst?titel=…&auteur=… wijst. Dit script leest titel en
// auteur uit die knoppen en vraagt de Voetnoot-server waar elk boek in Readwise
// staat. Die server zit achter Cloudflare Access: alleen met Koens inlog komt
// er een antwoord, voor een ander mislukt de vraag en verandert er niets.
// Bij een antwoord krijgt elke kaart een statusregel en links naar Readwise,
// Goodreads en Sequel; staat het boek al in Readwise, dan verdwijnt de knop.
//
// Bron: Vrijdag-Administratie/scripts/boekstatus.js; podcast_page.py kopieert
// het bij elke publicatie naar de oogst-repo.
(function () {
  var BASIS = "https://voetnoot.k83n.net";
  var knoppen = Array.prototype.slice.call(
    document.querySelectorAll('a.kijk[href^="' + BASIS + '/leeslijst?"]'));
  if (!knoppen.length) return;

  var boeken = knoppen.map(function (a) {
    var q = new URL(a.href).searchParams;
    return { knop: a, titel: q.get("titel") || "", auteur: q.get("auteur") || "" };
  });
  var query = boeken.map(function (b) {
    return "b=" + encodeURIComponent(b.titel + "|" + b.auteur);
  }).join("&");

  var TEKST = {
    want_to_read: "Staat op mijn leeslijst",
    currently_reading: "Ben ik nu aan het lezen",
    paused: "Even weggelegd",
    finished: "Gelezen",
    did_not_finish: "Niet uitgelezen",
    unsorted: "Staat in Readwise, nog niet ingedeeld"
  };

  function link(href, tekst) {
    var a = document.createElement("a");
    a.className = "kijk";
    a.href = href;
    a.textContent = tekst + " →";
    return a;
  }

  function toon(b, info) {
    var regel = document.createElement("p");
    regel.className = "notion-status boekstatus";
    if (info.status && TEKST[info.status]) {
      var t = TEKST[info.status];
      if (info.status === "finished" && info.rating) {
        t += " · " + "★".repeat(Math.round(info.rating)) + " (" + info.rating + ")";
      }
      regel.textContent = t;
      regel.className += " aanwezig";
      b.knop.style.display = "none";
    } else {
      regel.textContent = "Nog niet op mijn leeslijst";
    }
    b.knop.parentNode.insertBefore(regel, b.knop);

    var na = b.knop;
    function voeg(a) { na.parentNode.insertBefore(a, na.nextSibling); na.parentNode.insertBefore(document.createTextNode(" "), a); na = a; }
    if (info.readwise) voeg(link(info.readwise, "Readwise"));
    // Direct naar het boek: wat de server weet (Goodreads-ID uit Notion of
    // het ISBN), anders de link die de kaart zelf meekreeg (oude posts),
    // anders zoeken.
    voeg(link(info.goodreads || b.knop.getAttribute("data-goodreads") ||
      "https://www.goodreads.com/search?q=" +
      encodeURIComponent((b.titel + " " + b.auteur).trim()), "Goodreads"));
    voeg(link("shortcuts://run-shortcut?name=Zoek%20in%20Sequel&input=text&text=" +
      encodeURIComponent(b.titel), "Sequel"));
  }

  fetch(BASIS + "/api/boekstatus?" + query, { credentials: "include" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.boeken) return;
      boeken.forEach(function (b, i) { toon(b, d.boeken[i] || {}); });
    })
    .catch(function () { /* niet ingelogd of server onbereikbaar: niets tonen */ });
})();
