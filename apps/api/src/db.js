import mongoose from 'mongoose';
import { config } from './config.js';

export async function connectDb() {
  mongoose.set('strictQuery', true);
  if (mongoose.connection.readyState === 1) return;
  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 5
    });
    console.log('MongoDB Atlas conectado');
  } catch (error) {
    console.error('No se pudo conectar a MongoDB Atlas.');
    console.error('Revisa MONGODB_URI y, en Vercel, permite 0.0.0.0/0 en Network Access de Atlas.');
    console.error(error.message);
    throw error;
  }
}
