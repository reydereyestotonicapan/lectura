import { Question, SubmitResult } from '../types/api';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

export type TodayStackParamList = {
  Today: undefined;
  ReadingsList: undefined;
  ActivityList: undefined;
  ActivityDetail: { activityId: number };
  ReadingDetail: { dayId: number };
  Quiz: { dayId: number; date?: string };
  Results: {
    dayId: number;
    score: number;
    total: number;
    results: SubmitResult[];
    questions: Question[];
  };
  DayResults: { dayId: number; date: string };
};

export type AccountStackParamList = {
  Profile: undefined;
  Settings: undefined;
};

export type KidsStackParamList = {
  KidsReadings: undefined;
  KidsReadingDetail: { id: number };
  KidsPdfViewer: { id: number; title: string };
};

export type AppTabsParamList = {
  TodayTab: undefined;
  KidsTab: undefined;
  Account: undefined;
};
