const wait = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function run() {
  console.time('sequential');
  await wait(120, null);
  await wait(120, null);
  console.timeEnd('sequential');

  console.time('parallel');
  const [a, b] = await Promise.all([wait(120, 'a'), wait(120, 'b')]);
  console.timeEnd('parallel');
  console.log('results:', a, b);
}

run();
