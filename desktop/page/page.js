const again = document.querySelector(".btn");
again.addEventListener("click", () => {
  again.textContent = "Trying";
  setTimeout(() => { again.textContent = "Try again"; }, 4000);
});
