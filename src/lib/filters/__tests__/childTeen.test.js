import { CHILD_TEEN, CHILD_TEEN_LABEL, isChildTeen } from '../childTeen';

// Story 4.1, requirement 8: "Child & teen" under Expertise (D4, F5).
describe('isChildTeen', () => {
  test('the value and label', () => {
    expect(CHILD_TEEN).toBe('child-teen');
    expect(CHILD_TEEN_LABEL).toBe('Child & teen');
  });

  test('child_specialist and better_parent categories', () => {
    expect(isChildTeen({ specialist_category: 'child_specialist' })).toBe(true);
    expect(isChildTeen({ specialist_category: 'better_parent' })).toBe(true);
    expect(isChildTeen({ specialist_category: 'psychiatrist' })).toBe(false);
  });

  test('a title naming children, teens, adolescents or parenting', () => {
    expect(isChildTeen({ designation: 'Child Psychologist' })).toBe(true);
    expect(isChildTeen({ designation: 'Adolescent Counsellor' })).toBe(true);
    expect(isChildTeen({ designation: 'Clinical Psychologist' })).toBe(false);
  });

  test('area_of_expertise values (slugs or labels)', () => {
    expect(isChildTeen({ area_of_expertise: ['child-adolescent'] })).toBe(true);
    expect(isChildTeen({ area_of_expertise: ['Parenting'] })).toBe(true);
    expect(isChildTeen({ area_of_expertise: ['teen_issues'] })).toBe(true);
    expect(isChildTeen({ area_of_expertise: ['anxiety', 'relationships'] })).toBe(false);
  });

  test('words inside other words do not count; nothing is not child work', () => {
    expect(isChildTeen({ designation: 'Apparent Wellness Coach', area_of_expertise: ['childless-couples'] })).toBe(false);
    expect(isChildTeen(null)).toBe(false);
    expect(isChildTeen({})).toBe(false);
  });
});
