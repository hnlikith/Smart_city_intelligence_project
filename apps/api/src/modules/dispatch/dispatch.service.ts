import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';
import * as h3 from 'h3-js';

@Injectable()
export class DispatchService {
  private readonly logger = new Logger(DispatchService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async createTicket(data: {
    tenantId: string;
    incidentType: string;
    status?: string;
    priority: string;
    location: any;
    description: string;
  }) {
    this.logger.log(`Creating ticket: ${data.incidentType} - ${data.priority}`);
    return this.supabase.insertRecord('tickets', {
      tenant_id: data.tenantId,
      incident_type: data.incidentType,
      status: data.status || 'OPEN',
      priority: data.priority,
      location: data.location,
      description: data.description,
    });
  }

  async getActiveTickets(tenantId: string) {
    return this.supabase.queryRecords('tickets', tenantId, 100);
  }

  /**
   * Generates an H3 path for a Green Corridor and inserts it into active_emergencies.
   */
  async triggerGreenCorridor(
    startLat: number,
    startLng: number,
    endLat: number,
    endLng: number,
    type: string = 'AMBULANCE'
  ) {
    this.logger.log(`Triggering green corridor from ${startLat},${startLng} to ${endLat},${endLng}`);
    
    // The ML model uses H3 resolution 8 for the live traffic grid
    const resolution = 8;
    const startHex = h3.latLngToCell(startLat, startLng, resolution);
    const endHex = h3.latLngToCell(endLat, endLng, resolution);

    let pathCells: string[];
    try {
      pathCells = h3.gridPathCells(startHex, endHex);
    } catch (e) {
      this.logger.error(`Could not generate path from ${startHex} to ${endHex}: ${e.message}`);
      // Fallback: just put start and end if h3 fails (e.g., if distance is too great for a simple line)
      pathCells = [startHex, endHex];
    }

    const { data, error } = await this.supabase.getClient()
      .from('active_emergencies')
      .insert({
        type: type,
        path_h3_indexes: pathCells,
        current_hex_index: 0,
        is_active: true
      })
      .select()
      .single();

    if (error) {
      this.logger.error(`Failed to insert active emergency: ${error.message}`);
      throw new Error('Database insertion failed');
    }

    return data;
  }
}
