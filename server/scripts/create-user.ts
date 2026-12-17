// npm run create-user — membuat satu-satunya akun (SCHEMA.md 6.3).
// Interaktif secara bawaan. Untuk otomatisasi, isi semua variabel:
//   CREATE_USER_USERNAME, CREATE_USER_DISPLAY_NAME, CREATE_USER_PASSWORD
import { createInterface } from 'node:readline';
import { config } from '../src/config.js';
import { openDb } from '../src/db/connection.js';
import { migrateLatest } from '../src/db/migrate.js';
import { createUser, passwordProblem, UserInputError } from '../src/services/users.js';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    if (!hidden) return rl.question(question, resolve);
    // Sembunyikan ketikan kata sandi: tulis pertanyaan, lalu bungkam keluaran sampai Enter.
    const write = (rl as any)._writeToOutput;
    process.stdout.write(question);
    (rl as any)._writeToOutput = () => {};
    rl.question('', (answer) => {
      (rl as any)._writeToOutput = write;
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function readInput() {
  const env = process.env;
  if (env.CREATE_USER_USERNAME && env.CREATE_USER_DISPLAY_NAME && env.CREATE_USER_PASSWORD) {
    return {
      username: env.CREATE_USER_USERNAME,
      displayName: env.CREATE_USER_DISPLAY_NAME,
      password: env.CREATE_USER_PASSWORD,
    };
  }
  const username = await ask('Nama pengguna (untuk login): ');
  const displayName = await ask('Nama tampilan (mis. Bu Sari): ');
  for (;;) {
    const password = await ask('Kata sandi (minimal 8 karakter): ', true);
    const problem = passwordProblem(password);
    if (problem) {
      console.log(problem);
      continue;
    }
    if ((await ask('Ulangi kata sandi: ', true)) !== password) {
      console.log('Kata sandi tidak sama. Coba lagi.');
      continue;
    }
    return { username, displayName, password };
  }
}

const db = openDb(config.dbFile);
try {
  await migrateLatest(db);
  const input = await readInput();
  await createUser(db, input);
  console.log(`Akun "${input.username.trim()}" berhasil dibuat.`);
} catch (err) {
  if (!(err instanceof UserInputError)) throw err;
  console.error(`Gagal: ${err.message}`);
  process.exitCode = 1;
} finally {
  rl.close();
  await db.destroy();
}
