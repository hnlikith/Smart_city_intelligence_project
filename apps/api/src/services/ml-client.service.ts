import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class MlClientService {
  private mlBaseUrl: string;

  constructor(private config: ConfigService) {
    this.mlBaseUrl = this.config.get<string>('ML_SERVICE_URL') || 'http://localhost:8000';
  }

  async callTrafficPredict(payload: any) {
    const { data } = await axios.post(
      `${this.mlBaseUrl}/traffic/predict`,
      payload,
    );
    return data;
  }

  async callWastePredict(payload: any) {
    const { data } = await axios.post(
      `${this.mlBaseUrl}/waste/predict`,
      payload,
    );
    return data;
  }

  async callWaterAnalyze(payload: any) {
    const { data } = await axios.post(
      `${this.mlBaseUrl}/water/analyze`,
      payload,
    );
    return data;
  }

  async getTrafficHistory(location: string) {
    const { data } = await axios.get(
      `${this.mlBaseUrl}/traffic/history/${encodeURIComponent(location)}`,
    );
    return data;
  }

  /** Spec-compliant alias for callWastePredict */
  async callWastePrediction(payload: any) {
    return this.callWastePredict(payload);
  }

  async getWasteZones() {
    const { data } = await axios.get(`${this.mlBaseUrl}/waste/zones`);
    return data;
  }

  async getWaterSensors() {
    const { data } = await axios.get(`${this.mlBaseUrl}/water/sensors`);
    return data;
  }

  /** Real-time city-wide snapshot — all ~200 H3 hexagons across Bangalore */
  async getCitySnapshot() {
    const { data } = await axios.get(`${this.mlBaseUrl}/live/city-snapshot`);
    return data;
  }

  /** 24-hour ML-predicted history for a named Bangalore area */
  async getAreaHistory(area: string) {
    const { data } = await axios.get(`${this.mlBaseUrl}/live/area-history`, {
      params: { area },
    });
    return data;
  }
}
