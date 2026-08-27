async function loadUsers() {
  const response = await fetch('https://jsonplaceholder.typicode.com/users');

  if (!response.ok) throw new Error(`Request failed: ${response.status}`);

  const users = await response.json();
  console.log('users received:', users.length);
  console.table(users.slice(0, 5).map(({ id, name, email }) => ({ id, name, email })));
}

loadUsers().catch((error) => console.error(error));
