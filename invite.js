/* A friend's OWO TIK invite link (…/owo/?i=K7F2X#tik): shows who gets the credit and carries the code into the app.
   Phones and computers. Nothing is sent anywhere: the code stays on this device. */
(function () {
  var d = document, KEY = "owoTikInvite", DAYS = 14, OK = /^[2-9A-HJ-NP-Z]{5}$/;
  var pc = d.documentElement.dataset.dev === "pc";
  var code = (new URLSearchParams(location.search).get("i") || "").toUpperCase();
  try {
    if (OK.test(code)) localStorage.setItem(KEY, code + "|" + Date.now());
    else { var s = (localStorage.getItem(KEY) || "").split("|"); code = Date.now() - s[1] < DAYS * 864e5 ? s[0] : ""; }
  } catch (e) {}
  if (!OK.test(code)) return;
  // on TIK's card, and on its open page (…#tik opens it before this runs)
  d.querySelectorAll(pc ? '#tik [data-for="pc"] a.dl[data-only="' + d.documentElement.dataset.os + '"][href*="owo-tik-pc/"], #sheet-foot [data-for="pc"] a.dl[data-only="' + d.documentElement.dataset.os + '"][href*="owo-tik-pc/"]' :
    '#tik [data-for="phone"] a.dl[href*="owo-tik/"], #sheet-foot [data-for="phone"] a.dl[href*="owo-tik/"]').forEach(function (spot) {
  var box = d.createElement("p"); box.className = "invite";
  box.style.cssText = "margin:0 0 12px;padding:10px 14px;border-radius:14px;background:rgba(255,74,43,.12);font-size:15px;line-height:1.45";
  box.innerHTML = "🎁 <b>A friend invited you.</b> Download TIK, open it, and one " + (pc ? "click gives them a trophy (code <b></b>). Got TIK already? Type the code under Share." : "tap gives them a trophy (code <b></b>). Got TIK already? <a>Thank them now</a>");
  box.querySelectorAll("b")[1].textContent = code; var a = box.querySelector("a"); if (a) { a.style.cssText = "color:#ff4a2b;font-weight:600"; a.href = "owotik://invite/" + code; }
  spot.before(box);
  });
  // the app looks for this link when it asks "Did a friend send you OWO?", so nobody has to type the code
  addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href*="owo-tik-a"], a[href*="download/owo-tik-pc"]');
    if (a && navigator.clipboard) navigator.clipboard.writeText(location.origin + "/owo/?i=" + code + "#tik").catch(function () {});
  }, true);
})();
