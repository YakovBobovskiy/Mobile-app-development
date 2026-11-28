package ru.trainingdiary.app

import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class ExerciseTest {
    private val today = LocalDate.of(2026, 11, 28)
    private val valid = ExerciseDraft("  Жим   лёжа ", "2026-11-27", "3", "10", "42,5")

    @Test fun parsesDecimalCommaAndNormalizesName() {
        val result = valid.parse(7L, today).getOrThrow()
        assertEquals("Жим лёжа", result.name)
        assertEquals(7L, result.id)
        assertEquals(1275.0, result.volume, 0.001)
    }

    @Test fun validatesDateAndNumericBounds() {
        assertTrue(valid.copy(day = "2026-11-29").parse(today = today).isFailure)
        assertTrue(valid.copy(day = "2026-02-30").parse(today = today).isFailure)
        assertTrue(valid.copy(sets = "0").parse(today = today).isFailure)
        assertTrue(valid.copy(reps = "501").parse(today = today).isFailure)
        assertTrue(valid.copy(weight = "NaN").parse(today = today).isFailure)
        assertTrue(valid.copy(weight = "-1").parse(today = today).isFailure)
        assertTrue(valid.copy(weight = "0").parse(today = today).isSuccess)
    }

    @Test fun groupsMatchingExercisesByDateWithoutMixingExerciseNames() {
        val last = valid.parse(today = today).getOrThrow()
        val first = last.copy(day = last.day.minusDays(2), weight = 10.0)
        val other = last.copy(name = "Тяга", weight = 55.0)
        val progress = progressFor(listOf(last, other, first, last.copy(weight = 10.0)), "ЖИМ ЛЁЖА")
        assertEquals(listOf(first.day, last.day), progress.map { it.day })
        assertEquals(300.0, progress[0].volume, 0.001)
        assertEquals(1575.0, progress[1].volume, 0.001)
        assertTrue(progressFor(listOf(other), "Жим лёжа").isEmpty())
    }
}
