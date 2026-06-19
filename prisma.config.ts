import fs from 'fs';
import path from 'path';

let databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/^DATABASE_URL\s*=\s*["']?([^"\n\r#]+)["']?/m);
      if (match) {
        databaseUrl = match[1].trim();
      }
    }
  } catch (err) {
    console.error('Failed to parse .env file:', err);
  }
}

export default {
  schema: 'prisma/schema.prisma',
  datasource: {
    url: databaseUrl,
  },
};