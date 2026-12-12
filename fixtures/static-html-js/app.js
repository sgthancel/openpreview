let count = 0;
const result = document.getElementById('op-result');
document.getElementById('op-button').addEventListener('click', () => {
  count += 1;
  result.textContent = 'count: ' + count;
});

const form = document.getElementById('todo-form');
const input = document.getElementById('todo-input');
const list = document.getElementById('todo-list');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  const li = document.createElement('li');
  li.textContent = text;
  li.addEventListener('click', () => li.remove());
  list.appendChild(li);
  input.value = '';
});
