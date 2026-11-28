package ru.trainingdiary.app

import java.time.LocalDate
import java.util.Locale

data class Exercise(val id: Long = 0, val name: String, val day: LocalDate, val sets: Int, val reps: Int, val weight: Double) {
    val volume get() = sets * reps * weight
}

data class ExerciseDraft(
    val name: String = "",
    val day: String = LocalDate.now().toString(),
    val sets: String = "",
    val reps: String = "",
    val weight: String = "",
) {
    fun parse(id: Long = 0, today: LocalDate = LocalDate.now()): Result<Exercise> = runCatching {
        val clean = name.trim().replace(Regex("\\s+"), " ")
        require(clean.length in 2..60) { "Введите название длиной от 2 до 60 символов." }
        val date = runCatching { LocalDate.parse(day.trim()) }.getOrNull()
        require(date != null && date <= today) { "Введите дату в формате ГГГГ-ММ-ДД. Будущая дата недоступна." }
        val setCount = sets.trim().toIntOrNull()
        require(setCount != null && setCount in 1..100) { "Укажите от 1 до 100 подходов." }
        val repCount = reps.trim().toIntOrNull()
        require(repCount != null && repCount in 1..500) { "Укажите от 1 до 500 повторений." }
        val kilos = weight.trim().replace(',', '.').toDoubleOrNull()
        require(kilos != null && kilos in 0.0..1000.0) { "Укажите вес от 0 до 1000 кг." }
        Exercise(id, clean, date, setCount, repCount, kilos)
    }
}

fun exerciseKey(name: String): String = name.trim().lowercase(Locale.ROOT)

data class ProgressPoint(val day: LocalDate, val volume: Double)

fun progressFor(records: List<Exercise>, name: String): List<ProgressPoint> =
    records.filter { exerciseKey(it.name) == exerciseKey(name) }
        .groupBy { it.day }.toSortedMap()
        .map { (day, exercises) -> ProgressPoint(day, exercises.sumOf { it.volume }) }
