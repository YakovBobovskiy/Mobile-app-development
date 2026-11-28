package ru.trainingdiary.app

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.room.*
import java.time.LocalDate
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

@Entity(tableName = "exercises")
data class ExerciseRow(
    @PrimaryKey(autoGenerate = true) val id: Long,
    val name: String,
    val epochDay: Long,
    val sets: Int,
    val reps: Int,
    val weight: Double,
) {
    fun toExercise() = Exercise(id, name, LocalDate.ofEpochDay(epochDay), sets, reps, weight)
}

@Dao
interface ExerciseDao {
    @Query("SELECT * FROM exercises ORDER BY epochDay DESC, id DESC")
    fun observeAll(): kotlinx.coroutines.flow.Flow<List<ExerciseRow>>
    @Insert suspend fun insert(row: ExerciseRow)
    @Update suspend fun update(row: ExerciseRow): Int
    @Query("DELETE FROM exercises WHERE id = :id") suspend fun remove(id: Long): Int
}

@Database(entities = [ExerciseRow::class], version = 1, exportSchema = false)
abstract class TrainingDatabase : RoomDatabase() {
    abstract fun exercises(): ExerciseDao
}

sealed interface Journal {
    data object Loading : Journal
    data class Available(val entries: List<Exercise>) : Journal
    data object Unavailable : Journal
}

class TrainingModel(application: Application) : AndroidViewModel(application) {
    private val database = Room.databaseBuilder(application, TrainingDatabase::class.java, "training-diary.db").build()
    private val dao = database.exercises()
    private val loaded = MutableStateFlow<Journal>(Journal.Loading)
    val journal: StateFlow<Journal> = loaded
    private var subscription: Job? = null

    init { reload() }

    fun reload() {
        subscription?.cancel()
        loaded.value = Journal.Loading
        subscription = viewModelScope.launch {
            try {
                dao.observeAll().map { rows -> rows.map(ExerciseRow::toExercise) }
                    .collect { loaded.value = Journal.Available(it) }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                loaded.value = Journal.Unavailable
            }
        }
    }

    suspend fun save(exercise: Exercise): Boolean = write {
        val row = ExerciseRow(exercise.id, exercise.name, exercise.day.toEpochDay(), exercise.sets, exercise.reps, exercise.weight)
        if (exercise.id == 0L) {
            dao.insert(row)
            true
        } else dao.update(row) == 1
    }

    suspend fun remove(id: Long): Boolean = write { dao.remove(id) == 1 }

    private suspend fun write(action: suspend () -> Boolean): Boolean = try {
        action()
    } catch (e: CancellationException) {
        throw e
    } catch (_: Exception) {
        false
    }

    override fun onCleared() {
        database.close()
        super.onCleared()
    }
}
