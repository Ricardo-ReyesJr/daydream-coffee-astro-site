import { email } from "astro:schema";

/* Daydream Coffee — shared cart logic.
   Plain JavaScript, no libraries. Cart lives in localStorage so it
   survives page changes. Shared by every page on the site. */
(function () {
  "use strict";

  var KEY = "daydream-cart";

  function getCart() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try {
      localStorage.setItem(KEY, JSON.stringify(cart));
    } catch (e) {
      /* storage unavailable (private mode, etc.) — cart just won't persist */
    }
  }

  function cartCount(cart) {
    var n = 0;
    cart.forEach(function (item) { n += item.qty; });
    return n;
  }

  function cartTotal(cart) {
    var t = 0;
    cart.forEach(function (item) { t += item.price * item.qty; });
    return t;
  }

  function money(n) {
    return "$" + n;
  }

  /* Header badge: shows total item count, hidden when the cart is empty. */
  function updateBadge() {
    var el = document.querySelector(".cart-count");
    if (!el) return;
    var n = cartCount(getCart());
    el.textContent = n;
    el.classList.toggle("hidden", n === 0);
  }

  /* Little "added to cart" bubble at the bottom of the screen. */
  var toastTimer = null;
  function showToast(msg) {
    var toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2200);
  }

  /* Add an item. Same product + same grind stacks into one line. */
  function addToCart(item) {
    var cart = getCart();
    var key = item.id + "|" + (item.variant || "");
    var found = null;
    cart.forEach(function (line) {
      if (line.id + "|" + (line.variant || "") === key) found = line;
    });
    if (found) {
      found.qty += item.qty;
    } else {
      cart.push(item);
    }
    saveCart(cart);
    updateBadge();
    showToast(item.name + " added to cart");
  }

  /* ---- Add-to-cart buttons (homepage cards + product pages) ---- */
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-add-to-cart]");
    if (!btn) return;

    var qty = 1;
    var qtyInput = document.getElementById("qty-value");
    if (qtyInput) qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);

    var variant = "";
    var grind = document.getElementById("grind");
    if (grind) variant = grind.value;

    addToCart({
      id: btn.getAttribute("data-id"),
      name: btn.getAttribute("data-name"),
      price: parseFloat(btn.getAttribute("data-price")),
      img: btn.getAttribute("data-img"),
      variant: variant,
      qty: qty
    });
  });

  /* ---- Quantity stepper on product pages ---- */
  document.addEventListener("click", function (e) {
    var minus = e.target.closest("[data-qty-minus]");
    var plus = e.target.closest("[data-qty-plus]");
    if (!minus && !plus) return;
    var display = document.getElementById("qty-display");
    var hidden = document.getElementById("qty-value");
    if (!display || !hidden) return;
    var n = parseInt(hidden.value, 10) || 1;
    if (minus) n = Math.max(1, n - 1);
    if (plus) n = Math.min(99, n + 1);
    hidden.value = n;
    display.textContent = n;
  });

  /* ---- Cart page ---- */
  function renderCart() {
    var list = document.getElementById("cart-items");
    if (!list) return; /* not the cart page */

    var cart = getCart();
    var heading = document.getElementById("cart-heading");
    var totalEl = document.getElementById("cart-total");
    var box = document.getElementById("cart-box");
    var checkoutBtn = document.getElementById("go-checkout");

    if (heading) heading.textContent = "Your shopping cart (" + cartCount(cart) + ")";

    if (cart.length === 0) {
      list.innerHTML = '<p class="cart-empty">Your cart is empty — go find your next favorite cup.</p>';
      if (totalEl) totalEl.textContent = "$0";
      if (box) box.style.display = "none";
      if (checkoutBtn) checkoutBtn.style.display = "none";
      return;
    }

    if (box) box.style.display = "";
    if (checkoutBtn) checkoutBtn.style.display = "";

    var html = "";
    cart.forEach(function (item) {
      var key = item.id + "|" + (item.variant || "");
      html += '<div class="cart-line">';
      html += '<img src="' + item.img + '" alt="' + item.name + '">';
      html += '<div><div class="line-name">' + item.name + '</div>';
      if (item.variant) html += '<div class="line-variant">' + item.variant + '</div>';
      html += '<div class="line-controls">';
      html += '<button class="qty-btn" data-cart-dec="' + key + '" aria-label="Decrease quantity">−</button>';
      html += '<span class="qty-display">' + item.qty + '</span>';
      html += '<button class="qty-btn" data-cart-inc="' + key + '" aria-label="Increase quantity">+</button>';
      html += '<button class="remove-link" data-cart-remove="' + key + '">Remove</button>';
      html += '</div></div>';
      html += '<div class="line-price">' + money(item.price * item.qty) + '</div>';
      html += '</div>';
    });
    list.innerHTML = html;

    if (totalEl) totalEl.textContent = money(cartTotal(cart));
  }

  document.addEventListener("click", function (e) {
    var inc = e.target.closest("[data-cart-inc]");
    var dec = e.target.closest("[data-cart-dec]");
    var rem = e.target.closest("[data-cart-remove]");
    if (!inc && !dec && !rem) return;

    var key = (inc || dec || rem).getAttribute("data-cart-inc")
      || (dec && dec.getAttribute("data-cart-dec"))
      || (rem && rem.getAttribute("data-cart-remove"));
    var cart = getCart();

    cart = cart.filter(function (item) {
      var itemKey = item.id + "|" + (item.variant || "");
      if (itemKey !== key) return true;
      if (rem) return false;
      if (inc) item.qty = Math.min(99, item.qty + 1);
      if (dec) item.qty -= 1;
      return item.qty > 0;
    });

    saveCart(cart);
    updateBadge();
    renderCart();
  });

  /* ---- Checkout page ---- */
  function renderOrderSummary() {
    var summary = document.getElementById("order-summary");
    if (!summary) return; /* not the checkout page */
    var cart = getCart();
    if (cart.length === 0) {
      summary.innerHTML = '<p>Your cart is empty. <a href="/shop">Back to the shop</a></p>';
      return;
    }
    var html = "";
    cart.forEach(function (item) {
      html += '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line);">'
        + '<span>' + item.name + (item.variant ? ' <span style="color:var(--muted)">(' + item.variant + ')</span>' : '') + ' × ' + item.qty + '</span>'
        + '<strong>' + money(item.price * item.qty) + '</strong></div>';
    });
    html += '<div style="display:flex;justify-content:space-between;padding:14px 0 0;font-size:18px;font-weight:800;color:var(--navy);">'
      + '<span>Total</span><span>' + money(cartTotal(cart)) + '</span></div>';
    summary.innerHTML = html;
  }

  var checkoutForm = document.getElementById("checkout-form");
  if (checkoutForm) {
    checkoutForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      var cart = getCart();
      if (cart.length === 0) {
        showToast("Your cart is empty");
        return;
      }

      var button = checkoutForm.querySelector(
        'button[type="submit"]'
      );
      button.disabled = true;
      button.textContent = "Place order...";

      var payload = {
        customer: {
          name: document.getElementById("co-name").value,
          email: document.getElementById("co-email").value,
          address: document.getElementById("co-address").value,
          city: document.getElementById("co-city").value,
          zip: document.getElementById("co-zip").value
        },
        items: cart.map(function (item) {
          return {
            id: item.id,
            qty: item.qty,
            variant: item.variant || ""
          };
        }) 
      };

      try {
        var res = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload) 
        });
        var data = await res.json();

        if (!res.ok || !data.ok) {
          throw new error(
            data.error || "Order failed."
          );
        }

        var conf = document.getElementById("confirmation");
        var num = document.getElementById("order-number");
        if (num) num.textContent = data.orderId;
        checkoutForm.style.display = "none";
        var summaryWrap = document.getElementById("order-box");
        if (summaryWrap) {
          summaryWrap.style.display = "none"
        }
        if (conf) conf.style.display = "block";
        saveCart([]);
        updateBadge();
        window.scrollTo(0, 0);
      } catch (err) {
        showToast(err.message);
        button.disabled = false;
        button.textContent = "Place Order";
      }
    });
  }

  /* ---- Boot ---- */
  updateBadge();
  renderCart();
  renderOrderSummary();
})();
