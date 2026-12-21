const difficultyLabels: Record<string, string> = {
  'مبتدئ': 'Beginner',
  'متوسط': 'Intermediate',
  'متوسّط': 'Intermediate',
  'متقدم': 'Advanced',
  'متقدّم': 'Advanced',
  'مرجع': 'Reference',
  'ابدأ هنا': 'Start here',
};

export function englishDifficulty(value: string): string {
  return difficultyLabels[value] ?? value;
}
