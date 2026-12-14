import { Request, Response } from 'express';
import { getProjectBySlug } from '../db.js';
import { serializePublicProject } from '../security/projectAccess.js';

export const publicProjectsHandler = async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const project = await getProjectBySlug(slug);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (!project.isDeployed) return res.status(404).json({ error: 'Project not found' });
    res.set('Cache-Control', 'private, no-store');
    res.json(serializePublicProject(project, !project.isAuthEnabled));
  } catch (error: any) {
    console.error('[PublicProject] Error:', error);
    res.status(500).json({ error: error.message });
  }
};
