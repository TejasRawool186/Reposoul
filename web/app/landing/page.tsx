'use client';

import React from 'react';
import { LandingExperience } from '@/components/LandingExperience';

export default function StandaloneLandingPage() {
  return <LandingExperience withClerkAuth={false} />;
}
