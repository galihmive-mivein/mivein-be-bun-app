// src/modules/topology/topology.routes.ts
import { Elysia } from 'elysia';
import { chaosService } from '../chaos/chaos.service';

export const topologyRoutes = new Elysia({ prefix: '/api/v1/topology' })
	.get('/nodes', () => {
		const nodes = chaosService.getTopology();
		return {
			success: true,
			data: nodes
		};
	});
