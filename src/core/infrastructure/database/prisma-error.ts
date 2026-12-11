import { Prisma } from '@prisma/client';
import { DuplicateRecordError, PersistenceError } from '../../domain/persistence-error';

export async function guardWrite<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new DuplicateRecordError('Un enregistrement identique existe déjà.');
      }
      if (error.code === 'P2003') {
        throw new PersistenceError('La référence demandée est introuvable.');
      }
      if (error.code === 'P2025') {
        throw new PersistenceError('Un enregistrement à mettre à jour est introuvable.');
      }
    }
    throw error;
  }
}
