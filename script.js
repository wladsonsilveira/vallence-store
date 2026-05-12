const WHATSAPP_NUMBER = "5585985703686";
const cart = [];
let shipping = null;

const formatCurrency = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);

const onlyDigits = (value) => value.replace(/\D/g, "");

const cartPanel = document.querySelector("[data-cart-panel]");
const cartItems = document.querySelector("[data-cart-items]");
const cartCount = document.querySelector("[data-cart-count]");
const subtotalEl = document.querySelector("[data-subtotal]");
const shippingTotalEl = document.querySelector("[data-shipping-total]");
const cartTotal = document.querySelector("[data-cart-total]");
const shippingForm = document.querySelector("[data-shipping-form]");
const shippingStatus = document.querySelector("[data-shipping-status]");
const cepInput = document.querySelector("[data-cep]");
const whatsappOrder = document.querySelector("[data-whatsapp-order]");
const checkoutModal = document.querySelector("[data-checkout-modal]");
const checkoutSummary = document.querySelector("[data-checkout-summary]");
const checkoutStatus = document.querySelector("[data-checkout-status]");
const heroSlides = [...document.querySelectorAll("[data-hero-slide]")];
let activeHeroSlide = 0;

if (heroSlides.length > 1) {
  setInterval(() => {
    heroSlides[activeHeroSlide].classList.remove("is-active");
    activeHeroSlide = (activeHeroSlide + 1) % heroSlides.length;
    heroSlides[activeHeroSlide].classList.add("is-active");
  }, 4200);
}

const openCart = () => {
  cartPanel.classList.add("is-open");
  cartPanel.setAttribute("aria-hidden", "false");
};

const closeCart = () => {
  cartPanel.classList.remove("is-open");
  cartPanel.setAttribute("aria-hidden", "true");
};

const getSubtotal = () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

const getTotal = () => getSubtotal() + (shipping?.price || 0);

const getShippingEstimate = (cep) => {
  const firstDigit = Number(cep[0]);
  const baseByRegion = [38.9, 34.9, 32.9, 35.9, 39.9, 29.9, 31.9, 36.9, 42.9, 44.9];
  const daysByRegion = [5, 4, 4, 5, 6, 2, 3, 4, 6, 7];
  const extraItems = Math.max(cart.reduce((sum, item) => sum + item.quantity, 0) - 1, 0) * 4.5;

  return {
    price: baseByRegion[firstDigit] + extraItems,
    days: daysByRegion[firstDigit],
  };
};

const buildOrderText = () => {
  const lines = cart.map((item) => `- ${item.name} | Tam. ${item.size} | Qtd. ${item.quantity} | ${formatCurrency(item.price * item.quantity)}`);
  const freight = shipping
    ? `Sedex: ${formatCurrency(shipping.price)} | CEP ${shipping.cep} | prazo ${shipping.days} dias uteis`
    : "Sedex: ainda nao calculado";

  return encodeURIComponent(
    `Ola, Vallence Store! Quero finalizar meu pedido:\n\n${lines.join("\n")}\n\nProdutos: ${formatCurrency(getSubtotal())}\n${freight}\nTotal: ${formatCurrency(getTotal())}`
  );
};

const updateWhatsappLink = () => {
  const text = cart.length ? buildOrderText() : encodeURIComponent("Ola, Vallence Store! Quero conhecer a colecao Terra Legacy.");
  whatsappOrder.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
};

const renderCart = () => {
  cartItems.innerHTML = "";

  if (cart.length === 0) {
    cartItems.innerHTML = '<p class="empty-cart">Sua sacola esta vazia.</p>';
  } else {
    cart.forEach((item) => {
      const line = document.createElement("div");
      line.className = "cart-line";
      line.innerHTML = `
        <div>
          <strong>${item.name}</strong>
          <span>Tam. ${item.size} - ${formatCurrency(item.price)}</span>
          <div class="qty-controls" aria-label="Quantidade">
            <button type="button" data-decrease="${item.id}">-</button>
            <span>${item.quantity}</span>
            <button type="button" data-increase="${item.id}">+</button>
          </div>
        </div>
        <button type="button" class="remove-item" data-remove="${item.id}" aria-label="Remover item">X</button>
      `;
      cartItems.appendChild(line);
    });
  }

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  cartCount.textContent = itemCount;
  subtotalEl.textContent = formatCurrency(getSubtotal());
  shippingTotalEl.textContent = formatCurrency(shipping?.price || 0);
  cartTotal.textContent = formatCurrency(getTotal());
  checkoutSummary.textContent = cart.length
    ? `Pedido com ${itemCount} item(ns). Total atual: ${formatCurrency(getTotal())}.`
    : "Adicione itens para continuar.";
  updateWhatsappLink();
};

const addProduct = (card) => {
  const size = card.querySelector("[data-size]").value;
  const name = card.dataset.product;
  const price = Number(card.dataset.price);
  const id = `${name}-${size}`;
  const existing = cart.find((item) => item.id === id);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ id, name, price, size, quantity: 1 });
  }

  renderCart();
  openCart();
};

const calculateShipping = async (cep) => {
  if (cart.length === 0) {
    shippingStatus.textContent = "Adicione um produto antes de calcular o frete.";
    return;
  }

  const cleanCep = onlyDigits(cep);
  if (cleanCep.length !== 8) {
    shippingStatus.textContent = "Digite um CEP valido com 8 numeros.";
    return;
  }

  shippingStatus.textContent = "Verificando CEP...";

  try {
    const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
    const data = await response.json();

    if (data.erro) {
      shipping = null;
      shippingStatus.textContent = "CEP nao encontrado. Confira os numeros e tente novamente.";
      renderCart();
      return;
    }

    const estimate = getShippingEstimate(cleanCep);
    shipping = {
      cep: cleanCep.replace(/(\d{5})(\d{3})/, "$1-$2"),
      city: data.localidade,
      state: data.uf,
      price: estimate.price,
      days: estimate.days,
    };

    shippingStatus.textContent = `Sedex para ${data.localidade}/${data.uf}: ${formatCurrency(shipping.price)} em ate ${shipping.days} dias uteis.`;
    renderCart();
  } catch (error) {
    const estimate = getShippingEstimate(cleanCep);
    shipping = {
      cep: cleanCep.replace(/(\d{5})(\d{3})/, "$1-$2"),
      city: "CEP informado",
      state: "",
      price: estimate.price,
      days: estimate.days,
    };
    shippingStatus.textContent = `CEP validado pelo formato. Sedex estimado: ${formatCurrency(shipping.price)} em ate ${shipping.days} dias uteis.`;
    renderCart();
  }
};

document.querySelectorAll("[data-add-cart]").forEach((button) => {
  button.addEventListener("click", () => addProduct(button.closest("[data-product]")));
});

cartItems.addEventListener("click", (event) => {
  const increaseId = event.target.dataset.increase;
  const decreaseId = event.target.dataset.decrease;
  const removeId = event.target.dataset.remove;

  if (increaseId) {
    cart.find((item) => item.id === increaseId).quantity += 1;
  }

  if (decreaseId) {
    const item = cart.find((entry) => entry.id === decreaseId);
    item.quantity -= 1;
    if (item.quantity <= 0) {
      cart.splice(cart.indexOf(item), 1);
    }
  }

  if (removeId) {
    const item = cart.find((entry) => entry.id === removeId);
    cart.splice(cart.indexOf(item), 1);
  }

  if (cart.length === 0) {
    shipping = null;
    shippingStatus.textContent = "Informe o CEP para estimar prazo e frete.";
  }

  renderCart();
});

shippingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  calculateShipping(cepInput.value);
});

cepInput.addEventListener("input", () => {
  const cleanCep = onlyDigits(cepInput.value).slice(0, 8);
  cepInput.value = cleanCep.replace(/(\d{5})(\d{0,3})/, (_, first, second) => (second ? `${first}-${second}` : first));
});

document.querySelector("[data-cart-open]").addEventListener("click", openCart);
document.querySelector("[data-cart-close]").addEventListener("click", closeCart);

cartPanel.addEventListener("click", (event) => {
  if (event.target === cartPanel) {
    closeCart();
  }
});

document.querySelector("[data-checkout-open]").addEventListener("click", () => {
  checkoutStatus.textContent = "";
  checkoutModal.classList.add("is-open");
  checkoutModal.setAttribute("aria-hidden", "false");
});

document.querySelector("[data-checkout-close]").addEventListener("click", () => {
  checkoutModal.classList.remove("is-open");
  checkoutModal.setAttribute("aria-hidden", "true");
});

checkoutModal.addEventListener("click", (event) => {
  if (event.target === checkoutModal) {
    checkoutModal.classList.remove("is-open");
    checkoutModal.setAttribute("aria-hidden", "true");
  }
});

document.querySelector("[data-checkout-form]").addEventListener("submit", (event) => {
  event.preventDefault();

  if (cart.length === 0) {
    checkoutStatus.textContent = "Adicione produtos antes de finalizar.";
    return;
  }

  if (!shipping) {
    checkoutStatus.textContent = "Calcule o Sedex pelo CEP antes de finalizar.";
    return;
  }

  checkoutStatus.textContent = `Pedido ficticio gerado com sucesso. Total: ${formatCurrency(getTotal())}.`;
});

renderCart();
