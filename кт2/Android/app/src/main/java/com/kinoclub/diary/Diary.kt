package com.kinoclub.diary

import android.content.Context
import org.json.JSONObject

data class Movie(val id: String, val title: String, val year: Int, val genre: String, val summary: String, val tone: Int)

val movies = listOf(
    Movie("interstellar", "Интерстеллар", 2014, "Фантастика", "Бывший пилот Купер отправляется в космос искать новый дом для человечества.", 0xFF46556E.toInt()),
    Movie("ratatouille", "Рататуй", 2007, "Анимация", "Крыс Реми мечтает стать поваром и находит способ готовить на кухне парижского ресторана.", 0xFF826344.toInt()),
    Movie("knives-out", "Достать ножи", 2019, "Детектив", "Детектив Бенуа Блан расследует смерть писателя и выясняет, что его семья скрывает.", 0xFF745049.toInt()),
    Movie("truman-show", "Шоу Трумана", 1998, "Драма", "Труман Бёрбанк начинает замечать странности в своём городе и узнаёт, что его жизнь показывают по телевидению.", 0xFF416352.toInt()),
)

data class Entry(val rating: Int, val review: String, val updatedAt: Long)

class Diary(context: Context) {
    private val preferences = context.getSharedPreferences("film_diary", Context.MODE_PRIVATE)

    fun planned(movie: Movie): Boolean = preferences.getBoolean("planned_${movie.id}", false)

    fun togglePlan(movie: Movie) {
        preferences.edit().putBoolean("planned_${movie.id}", !planned(movie)).apply()
    }

    fun entry(movie: Movie): Entry? {
        val value = preferences.getString("entry_${movie.id}", null) ?: return null
        val json = JSONObject(value)
        return Entry(json.getInt("rating"), json.getString("review"), json.getLong("updatedAt"))
    }

    fun save(movie: Movie, rating: Int, review: String) {
        val value = JSONObject().put("rating", rating).put("review", review).put("updatedAt", System.currentTimeMillis())
        preferences.edit().putString("entry_${movie.id}", value.toString()).remove("planned_${movie.id}").apply()
    }

    fun plannedMovies(): List<Movie> = movies.filter(::planned)

    fun watchedMovies(): List<Pair<Movie, Entry>> = movies.mapNotNull { movie ->
        entry(movie)?.let { movie to it }
    }.sortedByDescending { it.second.updatedAt }
}
