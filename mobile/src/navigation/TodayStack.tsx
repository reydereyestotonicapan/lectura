import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { TodayStackParamList } from './types';
import TodayScreen from '../screens/TodayScreen';
import ReadingsScreen from '../screens/ReadingsScreen';
import ReadingDetailScreen from '../screens/ReadingDetailScreen';
import QuizScreen from '../screens/QuizScreen';
import ResultsScreen from '../screens/ResultsScreen';
import DayResultsScreen from '../screens/DayResultsScreen';
import ActivityListScreen from '../screens/ActivityListScreen';
import ActivityDetailScreen from '../screens/ActivityDetailScreen';
import { useTheme } from '../theme';

const Stack = createStackNavigator<TodayStackParamList>();

// These screens open from a day whose title is a long date, so iOS would
// fall back to its own "Back", in the phone's language. Spell it out.
const BACK_TITLE = 'Atrás';

export default function TodayStack() {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerTitleAlign: 'left',
        headerTitleStyle: { fontSize: 17, fontWeight: '500', color: colors.textPrimary },
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
      }}
    >
      <Stack.Screen name="Today" component={TodayScreen} options={{ title: 'Lectura de hoy' }} />
      <Stack.Screen name="ReadingsList" component={ReadingsScreen} options={{ title: 'Lecturas' }} />
      <Stack.Screen name="ActivityList" component={ActivityListScreen} options={{ title: 'Actividades' }} />
      <Stack.Screen name="ActivityDetail" component={ActivityDetailScreen} options={{ title: 'Actividad' }} />
      {/* No title: the date is the screen's hero, and the back button says where you came from. */}
      <Stack.Screen name="ReadingDetail" component={ReadingDetailScreen} options={{ title: '' }} />
      <Stack.Screen name="Quiz" component={QuizScreen} options={{ title: 'Preguntas', headerBackTitle: BACK_TITLE }} />
      <Stack.Screen name="Results" component={ResultsScreen} options={{ title: 'Resultados', headerBackTitle: BACK_TITLE }} />
      <Stack.Screen name="DayResults" component={DayResultsScreen} options={{ title: 'Resultados', headerBackTitle: BACK_TITLE }} />
    </Stack.Navigator>
  );
}
